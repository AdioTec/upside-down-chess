-- Upside Down Chess: "Report a bug" inbox.
-- Run once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run. Safe to re-run.
-- Read reports in Dashboard -> Table Editor -> feedback.

create table if not exists public.feedback (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  message text not null,
  contact text,
  page text,
  user_agent text,
  player_id uuid
);
alter table public.feedback enable row level security; -- no policies: never readable from the browser

drop function if exists public.submit_feedback(text, text, text, text, uuid);
create function public.submit_feedback(p_message text, p_contact text, p_page text, p_user_agent text, p_player uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_message is null or length(trim(p_message)) < 3 then raise exception 'message too short'; end if;
  -- Basic spam limits: 5 reports per player per 10 minutes, 200 per hour overall.
  if (select count(*) from feedback where player_id is not distinct from p_player and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'too many reports, please try again later';
  end if;
  if (select count(*) from feedback where created_at > now() - interval '1 hour') >= 200 then
    raise exception 'too many reports right now, please try again later';
  end if;
  insert into feedback (message, contact, page, user_agent, player_id)
  values (left(trim(p_message), 4000), nullif(left(trim(coalesce(p_contact, '')), 200), ''), left(p_page, 500), left(p_user_agent, 400), p_player);
end $$;

grant execute on function public.submit_feedback(text, text, text, text, uuid) to anon, authenticated;
