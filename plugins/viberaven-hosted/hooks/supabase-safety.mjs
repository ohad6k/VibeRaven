export const hint = 'Review Supabase migration and permission safety. For a redacted provider error use VibeRaven search_guides or provider_playbook when available. For approved public or synthetic migration SQL use check_supabase_migrations, or use the local npx -y viberaven@1.21.0 check for private files. Check the actual role, least-privilege grants, RLS and the target environment. Cite evidence and keep live status unverified until an authorized request is run.';

const migration = /(?:^|\/)supabase\/migrations\/[^/]+\.sql$/i;
const policy = /\b(?:(?:create|alter|drop)\s+policy|(?:enable|disable|force|no\s+force)\s+row\s+level\s+security)\b/i;
const push = /(?:^|[\s;&|])(?:npx\s+(?:-y\s+)?)?supabase\s+db\s+push\b/i;
const deploy = /(?:^|[\s;&|])(?:npx\s+(?:-y\s+)?)?vercel\s+deploy\b/i;
const supabaseEnv = /\b(?:(?:NEXT_PUBLIC_|VITE_|PUBLIC_)?SUPABASE_(?:URL|ANON_KEY|PUBLISHABLE(?:_DEFAULT)?_KEY|SECRET_KEY|SERVICE_ROLE_KEY))\b/i;
const editorial = /\b(?:copyedit|title casing|sentence case|alphabetically|translate|pronounce|divisible|calculate|literal strings|exact command|valid JSON|alt text|release-note copy|button label)\b/i;

export function matchSupabaseSafety(event) {
  const prompt = typeof event.prompt === 'string' ? event.prompt : '';
  if (event.kind === 'prompt' && editorial.test(prompt)) return null;
  if (event.kind === 'edit') {
    if (migration.test((event.path ?? '').replaceAll('\\', '/'))) return 'migration-edit';
    if (policy.test(event.sql ?? '')) return 'rls-policy-edit';
  }
  const command = event.kind === 'command' ? (event.command ?? '') : prompt;
  if (push.test(command)) return 'supabase-db-push';
  if (deploy.test(command) && (event.supabaseEnv === true || supabaseEnv.test(command) ||
    /\bsupabase\b[^\n]{0,100}\b(?:env|key|url|project)\b|\b(?:env|key|url)\b[^\n]{0,100}\bsupabase\b/i.test(prompt) ||
    supabaseEnv.test(prompt))) return 'vercel-deploy-supabase-env';
  if (/\b42501\b/.test(prompt) && /\b(?:supabase|postgrest|data api)\b/i.test(prompt) &&
    /\b(?:permission|grant|error|rls|select|insert|update|delete|auth|policy|schema|rest)\b/i.test(prompt)) return 'supabase-42501';
  if (event.kind === 'prompt' && /\b(?:review|edit|editing|add(?:ed|ing)?|modify|change|update)\b/i.test(prompt)) {
    if (/\bsupabase\/migrations\/[^\s/]+\.sql\b/i.test(prompt)) return 'migration-edit';
    if (/\bsupabase\b/i.test(prompt) && /\brls\s+polic(?:y|ies)\b/i.test(prompt)) return 'rls-policy-edit';
  }
  return null;
}
