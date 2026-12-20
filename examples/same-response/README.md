# Same HTTP response, different database rows

A service receives a duration in days and stores hours. It replies `{"saved":true}`. Which changes save the wrong value even though every response is 200?

## Try it with a coding agent

> Compare the versions in this example. Check the reply and the stored data after both requests. Identify the first step where each edit changes behavior. Report what you actually verified and any missing coverage. Ask before installing anything.

## Run it yourself

Use Git and Node.js 24.12+ on a trusted machine. Review the project, its dependencies and the code before running it. Extract the example into **its own directory**. The runner enumerates sources from a Git root. When starting from a download, in the new example directory only, run `git init`. No commit or remote is required. If this lives inside another project, copy just this folder to a new location first.

```sh
npm ci --ignore-scripts
npm run demo
```

The first command fetches the pinned packages. The second starts the example on loopback against a disposable local database and prints a comparison. It uses the actual `@viberaven/cli` 2.0.2 binary. No cloud account or Docker needed. The application and its dependencies execute with your operating system permissions. Use only the synthetic data provided.

| Version | After POST /extend/7 | After POST /extend/30 |
| --- | --- | --- |
| base | 168 hours expected | 720 hours expected |
| wrong-units | Different | Different |
| thirty-day-bug | Same | Different |
| repaired | Same | Same |

Each step writes one row. The table compares the state accumulated **up to that step** with the base. VibeRaven compares response bytes and local data fingerprints. The raw report counts rows and identifies the first observed difference. Inspect `hours.cjs` and `variants.json` to see the values each version computes. A difference needs an explanation. The base can be wrong too.

## Check the limit

Remove the second step from `viberaven.app.json` in a disposable copy and repeat. The 30-day defect now looks unchanged. Add the step back. Only exercised inputs count.

`npm run compare` calls `viberaven run --app --variants variants.json --benchmark --json`. The deliberate difference returns exit code 1. `npm run demo` treats displaying a complete comparison as success. It returns 2 if runs disagree, the comparison is inconclusive or the output cannot be interpreted. Use the raw command for automation. Neither command grants release approval.

## Where this helps

If the expected invariant is known, a query on a native test database asserting `hours = days * 24` also catches both defects. Comparing versions is helpful when you need to locate an unexpected write before deciding which assertion to keep. The local example covers two deterministic requests. It cannot establish production fidelity, unstated requirements, live service behavior or untested inputs.

[VibeRaven source and other examples](https://github.com/ohad6k/VibeRaven) · [Guide to comparing an app](https://github.com/ohad6k/VibeRaven#compare-your-own-app)
