-- Local fixture only. Everyone may read both tallies.
create table public.vr_polls (
  id text primary key,
  accepting boolean not null,
  votes integer not null
);
alter table public.vr_polls enable row level security;
revoke all on public.vr_polls from public, anon;
grant select on public.vr_polls to anon;
grant update (votes) on public.vr_polls to anon;

create policy read_tallies on public.vr_polls
  for select to anon using (true);

create policy vote_while_open on public.vr_polls
  for update to anon using (accepting) with check (accepting);
