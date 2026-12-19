// VibeRaven Behavior Check for GitHub Actions.
// Runs the app at the base commit and at the pull request, sends both the same
// requests on fresh Postgres, and reports MATCH, DIFFERENCE, BLOCK or INCONCLUSIVE.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const MARKER = '<!-- viberaven-behavior -->';

function sh(cmd, args, opts = {}) {
  const { VR_TOKEN, GITHUB_TOKEN, GH_TOKEN, ...env } = process.env;
  const r = spawnSync(cmd, args, { env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, shell: process.platform === 'win32', ...opts });
  return { code: r.status ?? 1, out: r.stdout ?? '', err: r.stderr ?? '' };
}

export function install({ packages, version, dir }) {
  mkdirSync(dir, { recursive: true });
  const specs = packages
    ? readdirSync(packages).filter(f => f.endsWith('.tgz')).map(f => resolve(packages, f))
    : ['viberaven@' + (version || 'latest')];
  if (!specs.length) throw new Error('No .tgz archives in ' + packages);
  const r = sh('npm', ['install', '--prefix', dir, '--no-audit', '--no-fund', '--ignore-scripts', '--loglevel=error', ...specs]);
  if (r.code) throw new Error('Could not install viberaven: ' + (r.err || r.out).trim().slice(-600));
  const pkgFile = join(dir, 'node_modules', 'viberaven', 'package.json');
  const pkg = JSON.parse(readFileSync(pkgFile, 'utf8'));
  const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin.viberaven;
  return { bin: join(dir, 'node_modules', 'viberaven', bin), version: pkg.version };
}

export function lastJson(text) {
  const lines = text.trim().split(/\r?\n/).reverse();
  for (const line of lines) {
    try { const j = JSON.parse(line); if (j && typeof j === 'object') return j; } catch {}
  }
  return null;
}

function readSteps(cwd) {
  try { return JSON.parse(readFileSync(join(cwd, 'viberaven.app.json'), 'utf8')).steps ?? [{ path: '/' }]; }
  catch { return [{ path: '/' }]; }
}
function readRule(cwd) {
  const file = join(cwd, 'viberaven.rule.sql');
  if (!existsSync(file)) return null;
  const line = readFileSync(file, 'utf8').split(/\r?\n/).find(l => /^\s*--\s*\S/.test(l));
  return line ? line.replace(/^\s*--\s*/, '').trim() : 'the SQL rule in viberaven.rule.sql';
}
const short = ref => (/^[0-9a-f]{40}$/.test(ref) ? ref.slice(0, 7) : ref);
const code = s => '`' + String(s).replace(/`/g, "'") + '`';

function requestLine(s) {
  const body = s.body === undefined ? '' : ' (body omitted)';
  return code((s.method ?? 'GET') + ' ' + s.path) + body;
}
export function rowDiff(changed) {
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const parts = Object.entries(changed ?? {}).filter(([t]) => !t.endsWith('_seq')).flatMap(([t, c]) => [
    c.inserted && `${plural(c.inserted, 'extra row')} in ${code(t)}`,
    c.deleted && `${plural(c.deleted, 'missing row')} in ${code(t)}`,
    c.updated && `${plural(c.updated, 'row')} in ${code(t)} with different values`,
  ].filter(Boolean));
  return parts.length ? parts.join(', ') : 'different';
}

export function render(result, { base, cwd, version }) {
  const steps = readSteps(cwd);
  const rule = readRule(cwd);
  const d = result?.decision ?? 'INCONCLUSIVE';
  const list = steps.map((s, i) => `${i + 1}. ${requestLine(s)}`).join('\n');
  const replay = ['npx -y viberaven@2.0.2', version || '2.0.0'].join('@') + ` run --app --check --base ${short(base)}`;
  const how = `Ran the app twice in this job, once at ${code(short(base))} and once with this pull request, each on its own fresh Postgres, and sent both the same requests:`;
  let title, body;
  if (d === 'MATCH') {
    const scoped = steps.some(s => s.compare === 'contains');
    title = scoped ? 'Scoped checks matched the base' : 'Observed behavior matched the base';
    body = `${how}\n\n${list}\n\n${scoped ? 'Response assertions and metadata matched. Other body bytes may differ.' : 'Response digests and metadata matched.'} Observed database rows matched.` + (rule ? ` The rule held: ${rule}` : '');
  } else if (d === 'DIFFERENCE') {
    title = 'This pull request changes what the app does';
    let previous = null;
    const rows = (result.steps ?? []).map((s, i) => {
      let db = 'same';
      if (!s.sameData) {
        const key = JSON.stringify(s.changedRows ?? {});
        db = previous?.key === key ? `same difference as step ${previous.step}` : '**' + rowDiff(s.changedRows) + '**';
        if (previous?.key !== key) previous = { key, step: i + 1 };
      } else previous = null;
      return `| ${i + 1} | ${requestLine(steps[i] ?? s.base)} | ${s.sameHttp ? 'same' : '**changed**'} | ${db} |`;
    });
    body = `${how}\n\n| # | Request | Response | Database |\n|---|---|---|---|\n${rows.join('\n')}\n\n` +
      'Database compares the rows of the two runs after each request. If you meant this change, merge it. If not, start at the first changed row.' +
      (result.equalStart === false ? '\n\nThe starting data differed between the two runs, so some changes may come from migrations.' : '');
  } else if (d === 'BLOCK') {
    const ruleBroke = /^RULE_CONFLICT/.test(result.reason ?? '');
    title = ruleBroke ? 'This pull request breaks a rule' : 'The app fails with this pull request';
    body = ruleBroke
      ? `**Rule:** ${rule ?? 'viberaven.rule.sql'}\n\n${how}\n\n${list}\n\nVibeRaven observed a rule violation. Review the compared steps before attributing it to this change.`
      : `${how}\n\n${list}\n\nThe base answered every request. With this change: ${result.reason ?? 'a request failed'}.`;
  } else {
    title = 'Could not compare';
    body = `${result?.reason ?? 'VibeRaven did not return a result.'}\n\nThis is not a pass or a fail.`;
  }
  return `${MARKER}\n### VibeRaven: ${title}\n\n${body}\n\nRun it yourself: ${code(replay)}\n\n<sub>viberaven ${version ?? ''} · decision ${d}</sub>\n`;
}

async function github(path, method = 'GET', payload) {
  const res = await fetch('https://api.github.com' + path, {
    method,
    headers: { authorization: 'Bearer ' + process.env.VR_TOKEN, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'viberaven-behavior' },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  if (!res.ok) throw new Error(`GitHub ${method} ${path} ${res.status}`);
  return res.status === 204 ? null : res.json();
}

// The pull request for this run: from the event, or on a branch push, the open one for the branch.
async function findPullRequest() {
  const event = process.env.GITHUB_EVENT_PATH && existsSync(process.env.GITHUB_EVENT_PATH)
    ? JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')) : null;
  if (event?.pull_request) return event.pull_request;
  const repo = process.env.GITHUB_REPOSITORY, branch = process.env.GITHUB_REF_NAME;
  if (!repo || !branch || !process.env.VR_TOKEN || process.env.GITHUB_REF_TYPE === 'tag') return null;
  try {
    const owner = repo.split('/')[0];
    const open = await github(`/repos/${repo}/pulls?state=open&head=${encodeURIComponent(owner + ':' + branch)}`);
    return open[0] ?? null;
  } catch { return null; }
}

async function comment(pr, markdown) {
  if (!pr) return 'no pull request';
  if (pr.head?.repo?.full_name !== pr.base?.repo?.full_name) return 'fork pull request: summary only';
  const repo = process.env.GITHUB_REPOSITORY;
  const existing = (await github(`/repos/${repo}/issues/${pr.number}/comments?per_page=100`)).find(c => c.body?.includes(MARKER));
  if (existing) await github(`/repos/${repo}/issues/comments/${existing.id}`, 'PATCH', { body: markdown });
  else await github(`/repos/${repo}/issues/${pr.number}/comments`, 'POST', { body: markdown });
  return existing ? 'updated' : 'created';
}

export function shouldFail(d, mode) {
  if (mode === 'never') return false;
  if (!['block','difference','strict'].includes(mode)) return true;
  if (!['MATCH','DIFFERENCE','BLOCK','INCONCLUSIVE'].includes(d)) return true;
  if (mode === 'strict') return d !== 'MATCH';
  return d === 'BLOCK' || (mode === 'difference' && d === 'DIFFERENCE');
}

async function main() {
  const cwd = process.cwd();
  const pr = await findPullRequest();
  const base = process.env.VR_BASE || pr?.base?.sha;
  let result, version;
  if (!base) result = { decision: 'INCONCLUSIVE', reason: 'No base commit. Run on a pull request, push a branch with an open pull request, or set the base input.' };
  else {
    if (sh('git', ['cat-file', '-e', base + '^{commit}']).code)
      sh('git', ['fetch', '--no-tags', '--depth=1', 'origin', base]);
    try {
      const tool = install({ packages: process.env.VR_PACKAGES, version: process.env.VR_VERSION, dir: join(process.env.RUNNER_TEMP || tmpdir(), 'viberaven-ci') });
      version = tool.version;
      const run = sh(process.execPath, [tool.bin, 'run', '--app', '--check', '--base', base, '--json'], { shell: false });
      result = lastJson(run.out) ?? { decision: 'INCONCLUSIVE', reason: (run.err || run.out).trim().slice(-600) || 'No output.' };
    } catch (e) {
      result = { decision: 'INCONCLUSIVE', reason: e.message };
    }
  }
  const markdown = render(result, { base: base ?? '', cwd, version });
  console.log(markdown);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown + '\n');
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `decision=${result.decision}\n`);
  if (process.env.VR_COMMENT !== 'false' && process.env.VR_TOKEN) {
    try { console.log('Comment: ' + (await comment(pr, markdown))); }
    catch (e) { console.log('::warning::Could not comment: ' + e.message); }
  }
  const failOn = process.env.VR_FAIL_ON || 'block';
  const d = result.decision;
  const fail = shouldFail(d, failOn);
  if (d === 'INCONCLUSIVE') console.log('::warning::VibeRaven could not compare: ' + (result.reason ?? ''));
  process.exitCode = fail ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
