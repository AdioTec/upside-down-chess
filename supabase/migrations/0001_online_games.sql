-- Upside Down Chess: online games by link (guests allowed).
-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: it drops and recreates the functions, and only creates tables if missing.

create extension if not exists pgcrypto with schema extensions;

-- Guest players. A guest keeps a random secret in their browser; only its hash is stored.
-- When accounts arrive, auth.users will be linked here.
create table if not exists public.players (
  id uuid primary key,
  secret_hash text not null,
  name text not null default 'Guest',
  created_at timestamptz not null default now()
);
alter table public.players enable row level security; -- no policies: never readable from the browser

create table if not exists public.games (
  id text primary key,
  variant text not null default 'upside-down' check (variant in ('upside-down', 'standard')),
  status text not null default 'waiting' check (status in ('waiting', 'active', 'finished')),
  white_id uuid references public.players(id),
  black_id uuid references public.players(id),
  white_name text,
  black_name text,
  initial_ms integer not null default 1800000,
  increment_ms integer not null default 0,
  white_ms integer not null default 1800000,
  black_ms integer not null default 1800000,
  moves text[] not null default '{}',
  turn_started_at timestamptz,
  result text check (result in ('1-0', '0-1', '1/2-1/2')),
  end_reason text,
  draw_offer text check (draw_offer in ('w', 'b')),
  rematch_offer text check (rematch_offer in ('w', 'b')),
  rematch_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.games enable row level security;
drop policy if exists "games are public to read" on public.games;
create policy "games are public to read" on public.games for select using (true);
-- No insert/update/delete policies: every change goes through the functions below.

do $$ begin
  alter publication supabase_realtime add table public.games;
exception when duplicate_object then null; end $$;

-- ---------- helpers ----------
create or replace function public._hash(p_secret text) returns text
language sql immutable as $$ select encode(extensions.digest(p_secret, 'sha256'), 'hex') $$;

create or replace function public._auth_player(p_player uuid, p_secret text, p_name text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_hash text;
begin
  if p_player is null or p_secret is null or length(p_secret) < 16 then raise exception 'bad player'; end if;
  select secret_hash into v_hash from players where id = p_player;
  if v_hash is null then
    insert into players (id, secret_hash, name) values (p_player, _hash(p_secret), coalesce(nullif(left(trim(p_name), 24), ''), 'Guest'));
  elsif v_hash <> _hash(p_secret) then
    raise exception 'bad player';
  elsif p_name is not null and trim(p_name) <> '' then
    update players set name = left(trim(p_name), 24) where id = p_player;
  end if;
end $$;

create or replace function public._seat(g games, p_player uuid) returns text
language sql immutable as $$
  select case when g.white_id = p_player then 'w' when g.black_id = p_player then 'b' else null end
$$;

create or replace function public._new_id() returns text language plpgsql as $$
declare alphabet text := 'abcdefghjkmnpqrstuvwxyz23456789'; v text := ''; b bytea := extensions.gen_random_bytes(10); i int;
begin
  for i in 0..9 loop v := v || substr(alphabet, (get_byte(b, i) % length(alphabet)) + 1, 1); end loop;
  return v;
end $$;

-- Returns the game ended on time for whoever is on move if their clock has run out (unchanged otherwise).
create or replace function public._check_flag(g games) returns games
language plpgsql as $$
declare v_mover text; v_left bigint;
begin
  if g.status <> 'active' or cardinality(g.moves) < 2 then return g; end if;
  v_mover := case when cardinality(g.moves) % 2 = 0 then 'w' else 'b' end;
  v_left := (case when v_mover = 'w' then g.white_ms else g.black_ms end)
            - floor(extract(epoch from (now() - g.turn_started_at)) * 1000)::bigint;
  if v_left <= 0 then
    g.status := 'finished'; g.end_reason := 'timeout';
    g.result := case when v_mover = 'w' then '0-1' else '1-0' end;
    if v_mover = 'w' then g.white_ms := 0; else g.black_ms := 0; end if;
  end if;
  return g;
end $$;

-- ---------- public API (called from the website) ----------
drop function if exists public.server_time();
create function public.server_time() returns timestamptz language sql stable as $$ select now() $$;

drop function if exists public.create_game(uuid, text, text, text, text, integer);
create function public.create_game(p_player uuid, p_secret text, p_name text, p_color text, p_variant text, p_initial_ms integer)
returns text language plpgsql security definer set search_path = public as $$
declare v_id text; v_color text := p_color; v_name text;
begin
  perform _auth_player(p_player, p_secret, p_name);
  if p_variant not in ('upside-down', 'standard') then raise exception 'bad variant'; end if;
  if p_initial_ms < 60000 or p_initial_ms > 7200000 then raise exception 'bad time control'; end if;
  if v_color not in ('w', 'b') then v_color := case when random() < 0.5 then 'w' else 'b' end; end if;
  select name into v_name from players where id = p_player;
  v_id := _new_id();
  insert into games (id, variant, white_id, black_id, white_name, black_name, initial_ms, white_ms, black_ms)
  values (v_id, p_variant,
    case when v_color = 'w' then p_player end, case when v_color = 'b' then p_player end,
    case when v_color = 'w' then v_name end, case when v_color = 'b' then v_name end,
    p_initial_ms, p_initial_ms, p_initial_ms);
  return v_id;
end $$;

drop function if exists public.join_game(text, uuid, text, text);
create function public.join_game(p_game text, p_player uuid, p_secret text, p_name text)
returns games language plpgsql security definer set search_path = public as $$
declare g games; v_name text;
begin
  perform _auth_player(p_player, p_secret, p_name);
  select * into g from games where id = p_game for update;
  if not found then raise exception 'game not found'; end if;
  if _seat(g, p_player) is not null then return g; end if;
  if g.status <> 'waiting' then raise exception 'game already started'; end if;
  select name into v_name from players where id = p_player;
  if g.white_id is null then g.white_id := p_player; g.white_name := v_name;
  else g.black_id := p_player; g.black_name := v_name; end if;
  g.status := 'active'; g.turn_started_at := now(); g.updated_at := now();
  update games set white_id = g.white_id, black_id = g.black_id, white_name = g.white_name, black_name = g.black_name,
    status = g.status, turn_started_at = g.turn_started_at, updated_at = g.updated_at where id = g.id;
  return g;
end $$;

drop function if exists public.make_move(text, uuid, text, text, integer, text, text);
create function public.make_move(p_game text, p_player uuid, p_secret text, p_uci text, p_ply integer,
  p_end_result text default null, p_end_reason text default null)
returns games language plpgsql security definer set search_path = public as $$
declare g games; v_seat text; v_mover text; v_ended boolean; v_elapsed bigint;
begin
  perform _auth_player(p_player, p_secret);
  select * into g from games where id = p_game for update;
  if not found then raise exception 'game not found'; end if;
  if g.status <> 'active' then raise exception 'game is not active'; end if;
  v_seat := _seat(g, p_player);
  v_mover := case when cardinality(g.moves) % 2 = 0 then 'w' else 'b' end;
  if v_seat is distinct from v_mover then raise exception 'not your turn'; end if;
  if p_ply <> cardinality(g.moves) then raise exception 'out of sync'; end if;
  if p_uci !~ '^[a-h][1-8][a-h][1-8][qrbn]?$' then raise exception 'bad move'; end if;

  g := _check_flag(g); v_ended := g.status = 'finished';
  if not v_ended then
    -- Clocks start once both sides have made their first move.
    v_elapsed := case when cardinality(g.moves) < 2 then 0
                 else floor(extract(epoch from (now() - g.turn_started_at)) * 1000)::bigint end;
    if v_mover = 'w' then g.white_ms := g.white_ms - v_elapsed + g.increment_ms;
    else g.black_ms := g.black_ms - v_elapsed + g.increment_ms; end if;
    g.moves := g.moves || p_uci;
    g.turn_started_at := now();
    if g.draw_offer is distinct from v_mover then g.draw_offer := null; end if; -- moving declines a pending offer
    if p_end_reason in ('checkmate', 'stalemate', 'insufficient', 'threefold', 'fifty')
       and p_end_result in ('1-0', '0-1', '1/2-1/2') then
      g.status := 'finished'; g.result := p_end_result; g.end_reason := p_end_reason;
    end if;
  end if;
  g.updated_at := now();
  update games set white_ms = g.white_ms, black_ms = g.black_ms, moves = g.moves, turn_started_at = g.turn_started_at,
    draw_offer = g.draw_offer, status = g.status, result = g.result, end_reason = g.end_reason, updated_at = g.updated_at
  where id = g.id;
  return g;
end $$;

drop function if exists public.claim_timeout(text);
create function public.claim_timeout(p_game text)
returns games language plpgsql security definer set search_path = public as $$
declare g games; v_ended boolean;
begin
  select * into g from games where id = p_game for update;
  if not found then raise exception 'game not found'; end if;
  g := _check_flag(g); v_ended := g.status = 'finished';
  if v_ended then
    update games set status = g.status, result = g.result, end_reason = g.end_reason,
      white_ms = g.white_ms, black_ms = g.black_ms, updated_at = now() where id = g.id;
  end if;
  return g;
end $$;

drop function if exists public.game_action(text, uuid, text, text);
-- p_action: resign | offer_draw (accepts if the opponent already offered) | decline_draw | abort | rematch
create function public.game_action(p_game text, p_player uuid, p_secret text, p_action text)
returns games language plpgsql security definer set search_path = public as $$
declare g games; v_seat text; v_opp text; v_ended boolean; v_new text;
begin
  perform _auth_player(p_player, p_secret);
  select * into g from games where id = p_game for update;
  if not found then raise exception 'game not found'; end if;
  v_seat := _seat(g, p_player);
  if v_seat is null then raise exception 'not a player in this game'; end if;
  v_opp := case when v_seat = 'w' then 'b' else 'w' end;

  if p_action = 'abort' then
    if g.status = 'waiting' or (g.status = 'active' and cardinality(g.moves) < 2) then
      g.status := 'finished'; g.end_reason := 'abort'; g.result := null;
    else raise exception 'too late to abort'; end if;
  elsif p_action = 'rematch' then
    if g.status <> 'finished' or g.white_id is null or g.black_id is null then raise exception 'no rematch available'; end if;
    if g.rematch_id is null then
      if g.rematch_offer = v_opp then
        v_new := _new_id();
        insert into games (id, variant, status, white_id, black_id, white_name, black_name, initial_ms, increment_ms, white_ms, black_ms, turn_started_at)
        values (v_new, g.variant, 'active', g.black_id, g.white_id, g.black_name, g.white_name, g.initial_ms, g.increment_ms, g.initial_ms, g.initial_ms, now());
        g.rematch_id := v_new;
      else
        g.rematch_offer := v_seat;
      end if;
    end if;
  else
    if g.status <> 'active' then raise exception 'game is not active'; end if;
    g := _check_flag(g); v_ended := g.status = 'finished';
    if not v_ended then
      if p_action = 'resign' then
        g.status := 'finished'; g.end_reason := 'resign'; g.result := case when v_seat = 'w' then '0-1' else '1-0' end;
      elsif p_action = 'offer_draw' then
        if g.draw_offer = v_opp then
          g.status := 'finished'; g.end_reason := 'agreement'; g.result := '1/2-1/2'; g.draw_offer := null;
        else g.draw_offer := v_seat; end if;
      elsif p_action = 'decline_draw' then
        if g.draw_offer = v_opp then g.draw_offer := null; end if;
      else raise exception 'unknown action'; end if;
    end if;
  end if;
  g.updated_at := now();
  update games set status = g.status, result = g.result, end_reason = g.end_reason, draw_offer = g.draw_offer,
    rematch_offer = g.rematch_offer, rematch_id = g.rematch_id, white_ms = g.white_ms, black_ms = g.black_ms, updated_at = g.updated_at
  where id = g.id;
  return g;
end $$;

revoke all on function public._auth_player(uuid, text, text) from public, anon, authenticated;
revoke all on function public._check_flag(games) from public, anon, authenticated;
revoke all on function public._new_id() from public, anon, authenticated;
grant execute on function public.server_time(), public.create_game(uuid, text, text, text, text, integer),
  public.join_game(text, uuid, text, text), public.make_move(text, uuid, text, text, integer, text, text),
  public.claim_timeout(text), public.game_action(text, uuid, text, text) to anon, authenticated;
