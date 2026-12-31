-- Apply on the existing project's database only. No public self-enrolment.
create table public.fsg_messages_test (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb check (state is null or (jsonb_typeof(state) = 'object' and octet_length(state::text) <= 2000000)),
  version integer not null default 0 check (version >= 0)
);
alter table public.fsg_messages_test enable row level security;
revoke all on table public.fsg_messages_test from public, anon, authenticated;
grant select on table public.fsg_messages_test to authenticated;
grant update(state,version) on table public.fsg_messages_test to authenticated;
create policy "Invited tester reads own row" on public.fsg_messages_test
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Invited tester updates own row" on public.fsg_messages_test
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
-- Provision by administrator only, from the verified account owner. No
-- credentials, UUIDs, or real account details are stored in the repository.
