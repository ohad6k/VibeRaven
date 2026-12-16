# VibeRaven Behavior Check

Git checks that your code still merges. This checks that your app still does the same thing.

On every pull request it runs your app twice, once at the base commit and once with the change, each on its own fresh Postgres. It sends both copies the same requests and compares the responses and the database rows after each one. Then it leaves one comment on the pull request:

| Decision | Meaning | Job |
|---|---|---|
| `MATCH` | Same requested observations and rows | passes |
| `DIFFERENCE` | The change alters what the app does. A table shows the first request where it differs | passes (set `fail-on: difference` to fail) |
| `BLOCK` | The change breaks your rule in `viberaven.rule.sql`, or a request fails | fails |
| `INCONCLUSIVE` | Could not compare (missing SQL, different dependencies, app did not start) | passes with a warning |

For a required check, set `fail-on: strict` and require the job in branch protection. Only MATCH passes in strict mode. Scoped assertions can match when other body bytes differ. Request bodies are omitted from the summary.

## Add it

```yaml
name: VibeRaven
on:
  pull_request:
permissions:
  contents: read
  pull-requests: write
jobs:
  behavior:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: 24
      - run: npm ci
      - uses: ohad6k/VibeRaven/actions/viberaven-behavior@v2.0.0
```

Your repo needs:

- a Node server or Next.js app that listens on `PORT` and reads `DATABASE_URL`;
- `schema.sql` or numbered SQL migrations;
- `viberaven.app.json` with the requests to send (1 to 16 steps);
- optionally `viberaven.rule.sql`, a view named `viberaven_violations` that returns a row when something is wrong.

```json
{
  "entry": "server.cjs",
  "steps": [
    { "method": "POST", "path": "/checkout", "body": { "payment": "pay_1", "amount": 40 } },
    { "method": "POST", "path": "/checkout", "body": { "payment": "pay_1", "amount": 40 } },
    { "path": "/orders" }
  ]
}
```

```sql
-- One payment must never become two orders.
create view viberaven_violations as
  select payment_id from orders group by payment_id having count(*) > 1;
```

The first comment line of the rule file is quoted in the pull request comment.

## Inputs

| Input | Default | |
|---|---|---|
| `base` | pull request base commit | Ref or commit to compare against |
| `working-directory` | `.` | App folder |
| `version` | `2.0.0` | viberaven version from npm |
| `packages` | | Folder of viberaven `.tgz` archives, for prerelease testing |
| `comment` | `true` | One updated comment on same-repository pull requests |
| `fail-on` | `block` | `block`, `difference`, `strict` or `never` |

## Limits

Requests run one after another, not at the same time. The app runs on the runner with outside network calls blocked for ordinary Node clients. That is not an OS sandbox: run only code you trust. Pull requests that change `package.json`, the lockfile, `viberaven.app.json` or the rule file return `INCONCLUSIVE`, because the two runs would not be comparable.
