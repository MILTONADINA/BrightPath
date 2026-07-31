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
function tokenizeShell(command) {
  const tokens = [];
  let current = '';
  let quote = null;
  let escaped = false;

  const pushCurrent = () => {
    if (current) tokens.push(current);
    current = '';
  };

  for (const char of command) {
    if (escaped) {
      current += char;
      escaped = false;
      continue;
    }
    if (quote) {
      if (char === quote) {
        quote = null;
      } else if (char === '\\' && quote === '"') {
        escaped = true;
      } else {
        current += char;
      }
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '\\') {
      escaped = true;
    } else if (char === '\n' || char === ';' || char === '|' || char === '&') {
      pushCurrent();
      tokens.push(char);
    } else if (/\s/.test(char)) {
      pushCurrent();
    } else {
      current += char;
    }
  }
  pushCurrent();
  return tokens;
}

const COMMAND_SEPARATORS = new Set(['\n', ';', '|', '&']);
const LOCAL_SQL_HOSTS = new Set(['localhost', '127.0.0.1']);

function isLocalHost(value) {
  return LOCAL_SQL_HOSTS.has(String(value).replace(/^\[|\]$/g, '').toLowerCase());
}

function libpqKeywordHosts(value) {
  const hosts = [];
  const hostPattern = /(?:^|\s)(?:host|hostaddr)\s*=\s*(?:'((?:\\.|[^'])*)'|"((?:\\.|[^"])*)"|([^\s]+))/gi;
  let match;

  while ((match = hostPattern.exec(value)) !== null) {
    const host = match[1] ?? match[2] ?? match[3] ?? '';
    hosts.push(host.replace(/\\(.)/g, '$1'));
  }

  return hosts;
}

/**
 * Return true only when every psql invocation names an unambiguous local
 * connection target outside its SQL payload.
 *
 * A raw substring search is unsafe: `PGHOST=localhost` can appear inside the
 * quoted SQL itself, and a local environment assignment does not override a
 * positional production connection URI. Tokenising lets us ignore `-c` SQL and
 * give any explicit remote/unknown connection string precedence.
 */
function hasOnlyExplicitlyLocalPsqlTargets(command) {
  const withoutHeredocBodies = command.replace(
    /<<-?\s*'?(\w+)'?[\s\S]*?\n\1(\n|$)/g,
    ' HEREDOC ',
  );
  const tokens = tokenizeShell(withoutHeredocBodies);
  const invocations = [];

  for (let index = 0; index < tokens.length; index += 1) {
    if (!/(^|\/)psql$/i.test(tokens[index])) continue;
    let start = index;
    while (start > 0 && !COMMAND_SEPARATORS.has(tokens[start - 1])) start -= 1;
    let end = index + 1;
    while (end < tokens.length && !COMMAND_SEPARATORS.has(tokens[end])) end += 1;
    invocations.push({ index, start, end });
  }
  if (invocations.length === 0) return false;

  return invocations.every(({ index, start, end }) => {
    const connectionTokens = [];
    for (let cursor = start; cursor < end; cursor += 1) {
      const token = tokens[cursor];
      if (cursor > index && (token === '-c' || token === '--command')) {
        cursor += 1; // the next shell word is SQL, never connection syntax
        continue;
      }
      if (cursor > index && token.startsWith('--command=')) continue;
      connectionTokens.push(token);
    }

    const uriHosts = [];
    const keywordHosts = [];
    const optionHosts = [];
    const envHosts = [];
    let ambiguousConnectionString = false;

    for (let cursor = 0; cursor < connectionTokens.length; cursor += 1) {
      const token = connectionTokens[cursor];
      const uriMatches = token.match(/postgres(?:ql)?:\/\/[^\s]+/gi) ?? [];
      for (const rawUri of uriMatches) {
        try {
          uriHosts.push(new URL(rawUri).hostname);
        } catch {
          ambiguousConnectionString = true;
        }
      }

      const parsedKeywordHosts = libpqKeywordHosts(token);
      keywordHosts.push(...parsedKeywordHosts);
      if (/(?:^|\s)service\s*=/i.test(token)) {
        // A libpq service can supply a host from pg_service.conf. Its target
        // cannot be proven local from the command text, even if PGHOST is set.
        ambiguousConnectionString = true;
      }
      if (/(?:^|\s)(?:host|hostaddr)\s*=/i.test(token)
          && parsedKeywordHosts.length === 0) {
        ambiguousConnectionString = true;
      }

      if (token === '-h' || token === '--host') {
        const host = connectionTokens[cursor + 1];
        if (host) optionHosts.push(host);
      } else if (token.startsWith('--host=')) {
        optionHosts.push(token.slice('--host='.length));
      } else if (/^PGHOST=/i.test(token)) {
        envHosts.push(token.slice(token.indexOf('=') + 1));
      }

      if (/\$(?:\{)?[A-Za-z_][A-Za-z0-9_]*(?:\})?/.test(token)) {
        ambiguousConnectionString = true;
      }
    }

    const allHosts = [...uriHosts, ...keywordHosts, ...optionHosts, ...envHosts];
    if (allHosts.some((host) => !isLocalHost(host))) return false;
    if (ambiguousConnectionString && uriHosts.length === 0) return false;
    return allHosts.length > 0;
  });
}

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

  // SQL is different from the other command-position checks: its executable
  // stays in `code`, but the SQL itself normally lives in a quoted -c argument,
  // a heredoc, or the quoted side of a pipe. Scan the raw payload only after the
  // stripped shell structure proves psql is actually being invoked. This keeps
  // documentation such as `git commit -m "Never DROP TABLE"` harmless.
  const runsPsql =
    /(^|[;&|]\s*|\$\(\s*)(?:(?:env|command|nohup)\s+)?(?:[A-Za-z_][A-Za-z0-9_]*\s*=\s*(?:STR|[^\s;&|]+)\s+)*(?:[^\s;&|]+\/)?psql\b/m.test(
      code,
    );
  const explicitlyLocalSqlTarget = hasOnlyExplicitlyLocalPsqlTargets(cmd);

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
  if (runsPsql &&
      /\b(DROP\s+(TABLE|DATABASE|SCHEMA)|TRUNCATE)\b/i.test(cmd) &&
      !explicitlyLocalSqlTarget) {
    deny('destructive SQL against a non-local target');
  }
  // Working-tree DESTROYERS. A parallel fix-agent ran `git stash` on the shared
  // tree (2026-07-24) and silently reverted every other in-flight edit — hours of
  // uncommitted work vanished mid-round. These commands discard uncommitted
  // changes wholesale and are never the right move for an agent editing a shared
  // checkout; a human can always run them directly.
  if (/git\s+stash\b(?!\s+(list|show))/.test(code)) {
    deny('git stash discards EVERY uncommitted change in the shared working tree (including other agents\' in-flight edits) — commit or edit files directly instead');
  }
  if (/git\s+reset\s+(--hard|--merge|--keep)\b/.test(code)) {
    deny('git reset --hard/--merge discards uncommitted work in the shared tree — needs a human');
  }
  if (/git\s+(checkout|restore)\b[^|;&]*(--force|-f)\b/.test(code)) {
    deny('forced git checkout/restore overwrites uncommitted work — needs a human');
  }
  if (/git\s+clean\b[^|;&]*-[a-zA-Z]*[dfx]/.test(code)) {
    deny('git clean deletes untracked files (new source + test files) — needs a human');
  }

  // history rewrites / hook bypass
  if (/git\s+(filter-repo|filter-branch)\b/.test(code)) deny('git history rewrite');
  if (/--no-verify\b/.test(code) && /git\s+(commit|push)/.test(code)) {
    deny('git --no-verify bypasses the secret-scan hook');
  }

  // docker run against a DEAD daemon = the false-green class: the shell wrapper
  // exits 0 with a one-line "Cannot connect to the Docker daemon" log, and a
  // backgrounded verification run then reads as passed (bit us twice, 2026-07).
  // Deny with the fix so the run is only attempted against a live daemon.
  // (docker info itself is cheap: ~50ms live, instant refusal when dead.)
  if (/(^|[;&|]\s*)docker\s+run\b/m.test(code)) {
    const { execFileSync } = await import('node:child_process');
    try {
      execFileSync('docker', ['info'], { stdio: 'ignore', timeout: 10000 });
    } catch {
      deny(
        'docker daemon is DOWN — this run would false-green with an empty log. Start it first: open -a Docker && until docker info >/dev/null 2>&1; do sleep 5; done',
      );
    }
  }
  process.exit(0);
} catch {
  process.exit(0); // fail open — guard bugs must not block work
}
