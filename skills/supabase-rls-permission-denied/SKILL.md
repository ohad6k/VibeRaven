---
name: supabase-rls-permission-denied
description: "Fix Supabase permission denied and RLS errors (PostgREST code 42501): permission denied for table, schema, function or sequence, and new row violates row-level security policy. Tells a missing grant from a failing RLS policy, gives the smallest SQL fix for the anon, authenticated or service_role caller, and explains why new tables fail after the October 30, 2026 Data API change. Use when a supabase-js query, insert or rpc fails for signed-in users, or works in the SQL editor and fails in the app."
---

# Supabase permission denied (42501): grant or RLS policy?

Two different problems share the code 42501. Read the message before you change anything.

| Message | Missing piece | Smallest fix |
|---|---|---|
| `permission denied for table notes` | A grant. RLS policies are not reached yet. | `grant select on table public.notes to authenticated;` |
| `permission denied for schema app` | Schema access | `grant usage on schema app to authenticated;` |
| `permission denied for function book_seat` | Execute | `grant execute on function public.book_seat(int) to authenticated;` |
| `permission denied for sequence notes_id_seq` | The sequence of a `serial` column | `grant usage on sequence public.notes_id_seq to authenticated;` |
| `new row violates row-level security policy for table "notes"` | A policy. The grant is fine. | An insert or update policy whose `with check` accepts this row |
| The same message, but that policy already accepts the row | A select policy. `insert(...).select()`, an upsert and an update by ID must also be able to read the new row. | A select policy that shows this row to this user. Leave the insert policy as it is. |
| `permission denied for table users` | A policy or function reads `auth.users` | Use `(select auth.uid())` or `(select auth.jwt() ->> 'email')` in the policy. Do not grant access to `auth.users`. |

A soft delete often fails with the new row message: setting `deleted_at` hides the row from a select policy that contains `deleted_at is null`. Let that policy show users their own deleted rows, and filter them in the query.

No error and an empty list is another case: the grant is fine and a policy hides the rows.

## Steps

1. **Name the caller.** Signed out is `anon`. Signed in is `authenticated`. A server with the secret or service role key is `service_role`. If a signed-in user shows up as `anon`, the session token did not reach the request, and a grant is the wrong fix.
2. **Name the operation.** `insert(...).select()` needs both `insert` and `select`. An update that filters by a column also needs `select`.
3. **Look for the grant in the migrations.** Since 2026, Supabase projects on the new default do not expose new public tables to the Data API. A table then needs an explicit grant even when RLS and policies are correct.
4. **Grant only that operation to only that role,** in a new migration. Show it to the user first.
5. **Keep RLS on.** Before you grant access to `anon` or `authenticated`, make sure the table has RLS enabled and a policy that limits the rows:

   ```sql
   alter table public.notes enable row level security;
   create policy "read own notes" on public.notes for select to authenticated
     using ((select auth.uid()) = user_id);
   grant select on table public.notes to authenticated;
   ```
6. **Repeat the failing request** as the same user, and once as another user who must not see the row.

## Do not

- Do not disable RLS or add `using (true)` to make the error go away.
- Do not move the call to the service role key in client code. That key skips every policy.
- Do not grant `all`, or grant to `anon` when only signed-in users need the table.

## Find the other tables with the same problem

The free local check reads the migrations and lists tables without RLS, open policies, and tables without a grant whose migration is dated October 30, 2026 or later. If the project itself was created after May 30, 2026, look at the grants of its older tables yourself. It needs no login and no database password. It downloads a package from npm, so ask the user first:

```bash
npx -y viberaven@2.0.2 check
```

It reads repository files. It does not see grants or policies that were changed in the Supabase dashboard. For the live project, use the Security Advisor in the Supabase dashboard.

More: https://viberaven.dev/supabase-october-30-data-api-grants and https://supabase.com/docs/guides/api/securing-your-api
