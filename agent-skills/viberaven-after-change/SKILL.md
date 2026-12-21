---
name: viberaven-after-change
description: Review a batch of changes to Supabase migrations, Postgres permissions, authentication, payments, webhooks, environment variables or deployment configuration with VibeRaven when the project or user requests a local repository check.
---

# Check risky changes before handoff

## When to run

If the user or project has opted into this workflow, consider one check after changes to

- migrations, RLS policies, grants, or Supabase/Postgres access code;
- authentication or session code;
- payments, Stripe or other webhook handlers;
- environment variables or deployment config (Vercel, Supabase).

Skip unrelated edits. Respect the project’s existing test commands. Obtain permission before installing packages, running code or writing files.

## Run the check

Tell the user what the command does and ask before the first run in a project. It downloads version 2.0.2 of the open-source `viberaven` package from npm, reads the source files and writes reports under `.viberaven/`. It needs no login or API key.

After a yes, from the repository root:

```bash
npx -y viberaven@2.0.2 check
```

## Act on the result

1. Read `.viberaven/agent-tasklist.md` and `.viberaven/gate-result.json`.
2. **`not_clear`:** report the affected files. If edits are authorized, fix the gaps in scope and check the batch again.
3. **`warning`:** report relevant warnings. Ask before expanding the task.
4. **`clear`:** continue the task's usual tests.

## Rules

- Use at most one initial check per batch of related changes. Keep the project’s own tests.
- A `clear` result covers the repository checks only. It is not a security audit and does not show what is live in Supabase or Vercel.
- When a gap needs a provider dashboard step (billing, DNS, webhooks, secrets), tell the user the exact step instead of claiming it is done.
