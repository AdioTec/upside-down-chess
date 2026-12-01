-- Upside Down Chess: time increments (e.g. 3+2, 5+3).
-- Run once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run. Safe to re-run.
-- Adds a create_game variant that takes an increment, and stops increments from being added
-- during the first two moves (when clocks are not running yet). The old create_game keeps working.

drop function if exists public.create_game(uuid, text, text, text, text, integer, integer);
create function public.create_game(p_player uuid, p_secret text, p_name text, p_color text, p_variant text,
  p_initial_ms integer, p_increment_ms integer)
returns text language plpgsql security definer set search_path = public as $$
declare v_id text;
begin
  if p_increment_ms < 0 or p_increment_ms > 60000 then raise exception 'bad time control'; end if;
  v_id := create_game(p_player, p_secret, p_name, p_color, p_variant, p_initial_ms);
  update games set increment_ms = p_increment_ms where id = v_id;
  return v_id;
end $$;

drop function if exists public.make_move(text, uuid, text, text, integer, text, text);
create function public.make_move(p_game text, p_player uuid, p_secret text, p_uci text, p_ply integer,
  p_end_result text default null, p_end_reason text default null)
returns games language plpgsql security definer set search_path = public as $$
declare g games; v_seat text; v_mover text; v_ended boolean; v_elapsed bigint; v_inc integer;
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
    -- Clocks (and increments) start once both sides have made their first move.
    v_elapsed := case when cardinality(g.moves) < 2 then 0
                 else floor(extract(epoch from (now() - g.turn_started_at)) * 1000)::bigint end;
    v_inc := case when cardinality(g.moves) < 2 then 0 else g.increment_ms end;
    if v_mover = 'w' then g.white_ms := g.white_ms - v_elapsed + v_inc;
    else g.black_ms := g.black_ms - v_elapsed + v_inc; end if;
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

grant execute on function public.create_game(uuid, text, text, text, text, integer, integer),
  public.make_move(text, uuid, text, text, integer, text, text) to anon, authenticated;
