#!/usr/bin/env node
// PreToolUse guard for Bash — denies destructive commands (exit 2).
// Registered in .claude/settings.json. Fails OPEN (exit 0) on internal errors
// so a guard bug can never block legitimate work; it only denies on a match.
//
// Denied classes:
//  - recursive force deletes outside temp dirs
//  - force-push to main/master
//  - destructive SQL (DROP TABLE/DATABASE, TRUNCATE) aimed at non-local hosts
//  - git history rewrites (filter-repo/filter-branch) and hook bypasses
let raw = '';
try {
  for await (const chunk of process.stdin) raw += chunk;
  const input = JSON.parse(raw || '{}');
  const cmd = String(input?.tool_input?.command ?? '');
  if (!cmd) process.exit(0);

  const deny = (reason) => {
    console.error(`[guard-dangerous-bash] Refusing: ${reason}\nCommand: ${cmd.slice(0, 200)}`);
    process.exit(2);
  };

  // Strip heredoc bodies and quoted strings so PROSE mentioning dangerous
  // commands (commit messages, docs) never trips the guard — only the command
  // position matters.
  const code = cmd
    .replace(/<<-?\s*'?(\w+)'?[\s\S]*?\n\1(\n|$)/g, ' HEREDOC ')
    .replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, ' STR ');

  // rm -rf at a command position, outside temp/build paths
  if (/(^|[;&|]\s*|\$\(\s*)rm\s+(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r)\b/m.test(code) &&
      !/(\/tmp\/|\$TMPDIR|AppData\\?\/?Local\\?\/?Temp|node_modules|\.dart_tool|coverage\/)/i.test(code)) {
    deny('rm -rf outside temp/build dirs needs a human');
  }
  // force-push to protected branches
  if (/git\s+push\b[^|;&]*(--force|-f)\b[^|;&]*\b(main|master)\b/.test(code) ||
      /git\s+push\b[^|;&]*\b(main|master)\b[^|;&]*(--force|-f)\b/.test(code)) {
    deny('force-push to main/master');
  }
  // destructive SQL at anything that is not clearly local
  if (/\b(DROP\s+(TABLE|DATABASE|SCHEMA)|TRUNCATE)\b/i.test(code) &&
      !/(localhost|127\.0\.0\.1)/.test(cmd)) {
    deny('destructive SQL against a non-local target');
  }
  // history rewrites / hook bypass
  if (/git\s+(filter-repo|filter-branch)\b/.test(code)) deny('git history rewrite');
  if (/--no-verify\b/.test(code) && /git\s+(commit|push)/.test(code)) {
    deny('git --no-verify bypasses the secret-scan hook');
  }
  process.exit(0);
} catch {
  process.exit(0); // fail open — guard bugs must not block work
}
