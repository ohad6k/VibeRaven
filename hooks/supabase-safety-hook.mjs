import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { hint, matchSupabaseSafety } from './supabase-safety.mjs';

const strings = (...items) => items.filter(value => typeof value === 'string').join('\n');
const envName = /^(?:NEXT_PUBLIC_|VITE_|PUBLIC_)?SUPABASE_(?:URL|ANON_KEY|PUBLISHABLE(?:_DEFAULT)?_KEY|SECRET_KEY|SERVICE_ROLE_KEY)$/i;
function hasSupabaseEnv(input, tool) {
  if ([...Object.keys(process.env), ...Object.keys(tool.env ?? {})].some(key => envName.test(key))) return true;
  const cwd = tool.working_directory ?? tool.workdir ?? input.cwd ?? input.workspace_roots?.[0];
  if (typeof cwd !== 'string') return false;
  try {
    const sample = resolve(cwd, '.env.example');
    if (statSync(sample).size > 64 * 1024) return false;
    return readFileSync(sample,'utf8').split(/\r?\n/).some(line => envName.test(line.split('=', 1)[0].trim().replace(/^export\s+/,'').trim()));
  } catch { return false; }
}

function patchReason(patch) {
  let match;
  for (const line of patch.split(/\r?\n/)) {
    const file = /^\*\*\* (?:Add|Update|Delete|Move to) File: (.+)$/.exec(line) ?? /^\*\*\* Move to: (.+)$/.exec(line);
    if (file) {
      match = matchSupabaseSafety({kind:'edit',path:file[1]});
      if (match) return match;
    }
  }
  const sql = patch.split(/\r?\n/).filter(line => /^[+-]/.test(line)).map(line => line.slice(1)).join('\n');
  return matchSupabaseSafety({kind:'edit',sql});
}

export function response(input, platform) {
  const event = input.hook_event_name;
  const tool = input.tool_input ?? {};
  const toolName = input.tool_name ?? '';
  let matched;
  if (event === 'UserPromptSubmit') {
    matched = matchSupabaseSafety({kind:'prompt',prompt:input.prompt});
  } else if (toolName === 'apply_patch') {
    matched = patchReason(strings(tool.command, tool.patch));
  } else if (/^(Write|Edit|MultiEdit|StrReplace|Delete)$/i.test(toolName)) {
    const edits = Array.isArray(tool.edits) ? tool.edits : [];
    matched = matchSupabaseSafety({kind:'edit',path:tool.file_path ?? tool.path ?? tool.target_file,
      sql:strings(tool.content,tool.old_string,tool.new_string,...edits.flatMap(edit => [edit.old_string,edit.new_string]))});
  } else if (/^(Shell|Bash)$/i.test(toolName)) {
    const command = strings(tool.command, input.command);
    matched = matchSupabaseSafety({kind:'command',command,
      supabaseEnv:/\bvercel\s+deploy\b/i.test(command) && hasSupabaseEnv(input,tool)});
    if (!matched && /^(PostToolUse|PostToolUseFailure|postToolUse|postToolUseFailure)$/.test(event)) {
      const output = input.tool_output ?? input.tool_response;
      const text = typeof output === 'string' ? output : JSON.stringify(output ?? {});
      const context = strings(command,text,input.error_message).slice(0,24000);
      matched = matchSupabaseSafety({kind:'prompt',prompt:context});
    }
  }
  if (!matched) return {};
  if (platform === 'cursor') return {additional_context:hint};
  return {hookSpecificOutput:{hookEventName:event,additionalContext:hint}};
}

if (process.argv[2]) {
  try { console.log(JSON.stringify(response(JSON.parse(readFileSync(0,'utf8')),process.argv[2]))); }
  catch { console.log('{}'); }
}
