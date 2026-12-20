# Can your RAG app retrieve another team's document?

The most similar document belongs to a different workspace. A check that only counts results will pass even when a user gets the wrong file.

This Node.js test uses [VibeRaven](https://github.com/ohad6k/VibeRaven/blob/main/docs/pg.md) to run PostgreSQL with pgvector on two connections. Each connection has its own transaction and workspace. Both ask the same question, then swap workspaces and ask a second question. Four fixed vectors keep the test independent of an embedding API, a language model and Docker.

## Run it

Review [the test](search.test.cjs), [policy](supabase/migrations/001_documents.sql), [fixtures](supabase/seed.sql) and [locked packages](package-lock.json). Use a fresh copy of this directory, Node.js 24.12+ and a trusted machine without project credentials. The database is temporary and listens on loopback without a password. The optional Supabase mode also opens a local API.

With permission to install the test dependencies, run these commands from this directory.

```sh
npm ci --ignore-scripts
npm test
```

Expect one passing test and these document IDs.

```text
blue / orange [101,201]
orange / blue [202,102]
```

`npm run test:supabase` runs the same SQL assertions after VibeRaven applies the local migration and seed in Supabase mode. Check for one applied migration and no skipped tests. Both modes check the extension, vector dimensions and cosine distance before testing retrieval.

## Make the test fail

In the example migration only, temporarily replace `USING (workspace = current_setting('app.workspace', true))` with `USING (true)`. Run `npm test` again. Both connections return document 201 for the first question. Blue should have received 101. Restore the original policy and rerun.

## Adapt it to your app

Keep the two requests and the expected IDs. Replace `retrieve` with the query your app actually runs. Make the nearest result belong to the other workspace for at least one query. Check that the right document is returned, since a policy that hides every row can also appear to isolate users.

The test simulates a trusted backend setting the workspace after authentication. The workspace value comes from the fixture. It cannot prove who a user is or which workspace they may select. Keep workspace assignment under the control of your authenticated server. The search runs under a restricted role.

This example checks exact retrieval over four rows. It does not test Supabase Auth, HTTP handlers, generated answers, approximate index recall or production performance. Use your own disposable PostgreSQL instance for deployment-specific versions, extensions or indexing behavior.

[pgvector distance operators](https://github.com/pgvector/pgvector#querying) · [PostgreSQL row security](https://www.postgresql.org/docs/18/ddl-rowsecurity.html) · [Supabase RAG with permissions](https://supabase.com/docs/guides/ai/rag-with-permissions)
