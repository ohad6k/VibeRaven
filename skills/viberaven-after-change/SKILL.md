---
name: viberaven-after-change
description: Checks risky edits before you say the work is done. Use after editing migrations, row-level security (RLS) policies, Supabase or Postgres access, authentication, payments or webhook handlers, environment variables, or deployment configuration.
---

# Check risky changes before handoff

## When to run

Run once after your edits and before telling the user the work is done, when the change touched any of these:

- migrations, RLS policies, grants, or Supabase/Postgres access code;
- authentication or session code;
- payments, Stripe or other webhook handlers;
- environment variables or deployment config (Vercel, Supabase).

Run it even when the user did not mention VibeRaven. Skip it for changes that touch none of these, such as copy or styling.

## Run the check

From the repository root:

```bash
npx -y viberaven@1.21.0 check
```

It reads the repository locally in about a second. It needs no login or API key and sends no code anywhere.

## Act on the result

1. Read `.viberaven/agent-tasklist.md` and `.viberaven/gate-result.json`.
2. **`not_clear`:** fix the gaps your change introduced, one at a time, then run the check once more for the batch.
3. **`warning`:** fix what belongs to the task; report the rest to the user in one line each.
4. **`clear`:** continue the task's usual tests.

## Rules

- Do not run the check after every small edit. Run it once per batch of related changes.
- A `clear` result covers the repository checks only. It is not a security audit and does not show what is live in Supabase or Vercel.
- When a gap needs a provider dashboard step (billing, DNS, webhooks, secrets), tell the user the exact step instead of claiming it is done.
