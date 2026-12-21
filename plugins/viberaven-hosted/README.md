# VibeRaven RLS Check for Supabase

Finds the Supabase access mistakes that coding agents ship: a table without row level security, a policy open to everyone, a grant that is missing or too wide. Paste migration SQL or name a public GitHub repository. You get the file, the line and a fix.

No sign-in and no API key. It uses the hosted server at `https://viberaven.dev/mcp`.

## What to ask

- "Check the Supabase migrations in github.com/owner/app for missing RLS."
- "Here is my migration. Can another signed-in user read these rows?"
- "Why does Supabase return 42501 permission denied for table notes?"
- "Two people booked the last seat. Test this function with two users at once."

## What it checks

- Tables without row level security, and tables with it enabled but no policies
- Policies that let everyone read or write
- `security definer` functions that anonymous or signed-in users can call
- Data API grants, including the change Supabase made on October 30, 2026
- Payment webhook routes in a public repository
- Two users running the same SQL at once, on PostgreSQL

## What it cannot see

The review is static. It reads the migrations you pass or the ones in the public repository, at one commit. It does not see your live database, changes made only in the Supabase dashboard, or private repositories. For a private repository, paste the SQL or run the local check. No findings means these rules found nothing in the files they read. It does not prove that the app is secure.

## Install in Claude Code

```text
/plugin marketplace add ohad6k/VibeRaven
/plugin install viberaven-hosted@viberaven-plugins
```

## Data

The SQL and questions you pass are sent to `https://viberaven.dev/mcp`. Never send credentials or `.env` contents. The plugin itself contains only instructions and the server address. It runs no code on your computer. See the [privacy policy](https://viberaven.dev/privacy).

The skill also describes an optional local check, `npx -y viberaven@2.0.2 check`, for a project folder with a shell. It downloads the npm package, reads the project and writes reports to `.viberaven/`. Installing this plugin does not run it.

The `viberaven` plugin in the same catalog runs a local MCP server instead. Install the one that fits the task.
