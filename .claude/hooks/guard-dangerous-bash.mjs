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
const LOCAL_SQL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);
const PSQL_OPTIONS_WITH_VALUES = new Set([
  '-c', '--command',
  '-f', '--file',
  '-F', '--field-separator',
  '-L', '--log-file',
  '-o', '--output',
  '-P', '--pset',
  '-p', '--port',
  '-R', '--record-separator',
  '-T', '--table-attr',
  '-U', '--username',
  '-v', '--set', '--variable',
]);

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

function inspectLibpqTarget(value) {
  const hosts = [];
  let ambiguous = false;
  const uriMatches = value.match(/postgres(?:ql)?:\/\/[^\s]+/gi) ?? [];

  for (const rawUri of uriMatches) {
    try {
      hosts.push(new URL(rawUri).hostname);
    } catch {
      ambiguous = true;
    }
  }

  const keywordHosts = libpqKeywordHosts(value);
  hosts.push(...keywordHosts);
  if (/(?:^|\s)service\s*=/i.test(value)) {
    // pg_service.conf can supply a host that is invisible in this command.
    ambiguous = true;
  }
  if (/(?:^|\s)(?:host|hostaddr)\s*=/i.test(value)
      && keywordHosts.length === 0) {
    ambiguous = true;
  }
  if (/\$(?:\(|\{?[A-Za-z_])|`/.test(value)) {
    ambiguous = true;
  }

  return { hosts, ambiguous };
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
    const hosts = [];
    let ambiguous = false;
    let databaseSeen = false;
    let optionsEnded = false;

    const addTarget = (value) => {
      const target = inspectLibpqTarget(value ?? '');
      hosts.push(...target.hosts);
      ambiguous ||= target.ambiguous;
    };
    const addHost = (value) => {
      if (!value || /\$(?:\(|\{?[A-Za-z_])|`/.test(value)) {
        ambiguous = true;
        return;
      }
      hosts.push(value);
    };

    // Environment assignments are only connection inputs before `psql`.
    // Text such as `-v PGHOST=prod` after it is a psql variable, not a host.
    for (let cursor = start; cursor < index; cursor += 1) {
      const token = tokens[cursor];
      if (/^PGHOST(?:ADDR)?=/i.test(token)) {
        addHost(token.slice(token.indexOf('=') + 1));
      } else if (/^PGDATABASE=/i.test(token)) {
        addTarget(token.slice(token.indexOf('=') + 1));
      } else if (/^PGSERVICE=/i.test(token)) {
        ambiguous = true;
      }
    }

    for (let cursor = index + 1; cursor < end; cursor += 1) {
      const token = tokens[cursor];

      if (!optionsEnded && token === '--') {
        optionsEnded = true;
        continue;
      }
      if (!optionsEnded && (token === '-d' || token === '--dbname')) {
        addTarget(tokens[cursor + 1]);
        databaseSeen = true;
        cursor += 1;
        continue;
      }
      if (!optionsEnded && token.startsWith('--dbname=')) {
        addTarget(token.slice('--dbname='.length));
        databaseSeen = true;
        continue;
      }
      if (!optionsEnded && token.startsWith('-d') && token.length > 2) {
        addTarget(token.slice(2));
        databaseSeen = true;
        continue;
      }
      if (!optionsEnded && (token === '-h' || token === '--host')) {
        addHost(tokens[cursor + 1]);
        cursor += 1;
        continue;
      }
      if (!optionsEnded && token.startsWith('--host=')) {
        addHost(token.slice('--host='.length));
        continue;
      }
      if (!optionsEnded && token.startsWith('-h') && token.length > 2) {
        addHost(token.slice(2));
        continue;
      }
      if (!optionsEnded && PSQL_OPTIONS_WITH_VALUES.has(token)) {
        cursor += 1;
        continue;
      }
      if (!optionsEnded && token.startsWith('-')) continue;

      if (!databaseSeen) {
        addTarget(token);
        databaseSeen = true;
      }
      // A second positional argument is USERNAME, never connection conninfo.
    }

    if (ambiguous) return false;
    return hosts.length > 0 && hosts.every(isLocalHost);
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
