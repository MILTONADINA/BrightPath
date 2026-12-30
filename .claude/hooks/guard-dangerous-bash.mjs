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
      // A backslash-newline pair is removed by the shell before tokenization.
      if (char !== '\n') current += char;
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
    } else if (char === '\n' || char === ';' || char === '|' || char === '&'
        || char === '(' || char === ')' || char === '{' || char === '}') {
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

const COMMAND_SEPARATORS = new Set([
  '\n', ';', '|', '&', '(', ')', '{', '}',
]);
const SHELL_COMMAND_PREFIXES = new Set([
  '!', 'if', 'then', 'do', 'else', 'elif', 'while', 'until',
]);
const COMMAND_STRING_SHELLS = new Set(['bash', 'sh', 'zsh']);
const SHELL_OPTIONS_WITH_VALUES = new Set([
  '-O', '+O', '-o', '+o', '--init-file', '--rcfile',
]);
const LOCAL_SQL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);
const PSQL_SHORT_OPTIONS_WITH_VALUES = new Set([
  'c', 'd', 'f', 'F', 'h', 'L', 'o', 'P', 'p', 'R', 'T', 'U', 'v',
]);
const PSQL_LONG_OPTIONS = [
  { name: 'command', takesValue: true },
  { name: 'dbname', takesValue: true, target: 'database' },
  { name: 'file', takesValue: true },
  { name: 'list' },
  { name: 'variable', takesValue: true },
  { name: 'set', takesValue: true },
  { name: 'single-transaction' },
  { name: 'help' },
  { name: 'version' },
  { name: 'echo-all' },
  { name: 'no-readline' },
  { name: 'no-psqlrc' },
  { name: 'quiet' },
  { name: 'single-step' },
  { name: 'single-line' },
  { name: 'no-align' },
  { name: 'csv' },
  { name: 'field-separator', takesValue: true },
  { name: 'html' },
  { name: 'pset', takesValue: true },
  { name: 'record-separator', takesValue: true },
  { name: 'tuples-only' },
  { name: 'table-attr', takesValue: true },
  { name: 'expanded' },
  { name: 'field-separator-zero' },
  { name: 'record-separator-zero' },
  { name: 'output', takesValue: true },
  { name: 'log-file', takesValue: true },
  { name: 'no-password' },
  { name: 'password' },
  { name: 'host', takesValue: true, target: 'host' },
  { name: 'port', takesValue: true },
  { name: 'username', takesValue: true },
];
const RM_LONG_OPTIONS = [
  'directory', 'force', 'interactive', 'one-file-system',
  'no-preserve-root', 'preserve-root', 'recursive', 'verbose',
  'help', 'version',
];
const GIT_GLOBAL_OPTIONS_WITH_VALUES = new Set([
  '-C', '-c', '--git-dir', '--work-tree', '--namespace', '--super-prefix',
  '--config-env', '--attr-source',
]);
const GIT_GLOBAL_FLAGS = new Set([
  '-p', '-P', '--paginate', '--no-pager', '--bare', '--no-replace-objects',
  '--literal-pathspecs', '--glob-pathspecs', '--noglob-pathspecs',
  '--icase-pathspecs', '--no-lazy-fetch', '--no-optional-locks', '--no-advice',
]);
const GIT_TERMINAL_GLOBAL_OPTIONS = new Set([
  '-v', '--version', '-h', '--help', '--html-path', '--man-path',
  '--info-path', '--exec-path', '--build-options',
]);
const PROTECTED_GIT_BRANCHES = new Set(['main', 'master']);
const GIT_RESET_LONG_OPTIONS = [
  'mixed', 'soft', 'hard', 'merge', 'keep', 'recurse-submodules',
  'refresh', 'quiet', 'patch', 'intent-to-add', 'pathspec-from-file',
  'pathspec-file-nul',
];
const GIT_RESTORE_LONG_OPTIONS = [
  'source', 'staged', 'worktree', 'ignore-unmerged', 'overlay', 'quiet',
  'recurse-submodules', 'progress', 'merge', 'conflict', 'ours', 'theirs',
  'patch', 'ignore-skip-worktree-bits', 'pathspec-from-file',
  'pathspec-file-nul',
];
const GIT_CHECKOUT_LONG_OPTIONS = [
  'guess', 'overlay', 'quiet', 'recurse-submodules', 'progress', 'merge',
  'conflict', 'detach', 'track', 'force', 'orphan', 'overwrite-ignore',
  'ignore-other-worktrees', 'ours', 'theirs', 'patch',
  'ignore-skip-worktree-bits', 'pathspec-from-file', 'pathspec-file-nul',
];
const GIT_PUSH_LONG_OPTIONS = [
  'verbose', 'quiet', 'repo', 'all', 'branches', 'mirror', 'delete', 'tags',
  'dry-run', 'porcelain', 'force', 'force-with-lease', 'force-if-includes',
  'recurse-submodules', 'thin', 'receive-pack', 'exec', 'set-upstream',
  'progress', 'prune', 'no-verify', 'verify', 'follow-tags', 'signed',
  'atomic', 'push-option', 'server-option', 'ipv4', 'ipv6',
];
const GIT_CLEAN_LONG_OPTIONS = [
  'quiet', 'dry-run', 'force', 'interactive', 'directories', 'exclude',
  'ignored', 'ignored-matching', 'help',
];

const basename = (value) => String(value).split('/').at(-1);
const isPsqlExecutable = (value) => basename(value).toLowerCase() === 'psql';
const isRmExecutable = (value) => basename(value).toLowerCase() === 'rm';
const isGitExecutable = (value) => basename(value).toLowerCase() === 'git';

function resolvePsqlLongOption(name) {
  const matches = PSQL_LONG_OPTIONS.filter((option) =>
    option.name === name || option.name.startsWith(name));
  return matches.length === 1 ? matches[0] : null;
}

function extractExecutableSubstitutions(command) {
  const substitutions = [];
  let quote = null;
  let escaped = false;

  const commandSubstitutionEnd = (openIndex) => {
    let depth = 1;
    let innerQuote = null;
    let innerEscaped = false;
    for (let index = openIndex + 1; index < command.length; index += 1) {
      const char = command[index];
      if (innerEscaped) {
        innerEscaped = false;
        continue;
      }
      if (innerQuote) {
        if (char === innerQuote) innerQuote = null;
        else if (char === '\\' && innerQuote === '"') innerEscaped = true;
        continue;
      }
      if (char === '\\') {
        innerEscaped = true;
      } else if (char === '"' || char === "'") {
        innerQuote = char;
      } else if (char === '$' && command[index + 1] === '(') {
        depth += 1;
        index += 1;
      } else if (char === ')') {
        depth -= 1;
        if (depth === 0) return index;
      }
    }
    return -1;
  };

  for (let index = 0; index < command.length; index += 1) {
    const char = command[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === '\\' && quote !== "'") {
      escaped = true;
      continue;
    }
    if (char === "'" && quote !== '"') {
      quote = quote === "'" ? null : "'";
      continue;
    }
    if (char === '"' && quote !== "'") {
      quote = quote === '"' ? null : '"';
      continue;
    }
    if (quote === "'") continue;

    if (char === '$' && command[index + 1] === '(') {
      const end = commandSubstitutionEnd(index + 1);
      if (end !== -1) {
        substitutions.push(command.slice(index + 2, end));
        index = end;
      }
      continue;
    }
    if (char === '`') {
      let end = index + 1;
      for (; end < command.length; end += 1) {
        if (command[end] === '\\') {
          end += 1;
        } else if (command[end] === '`') {
          break;
        }
      }
      if (end < command.length) {
        substitutions.push(command.slice(index + 1, end));
        index = end;
      }
    }
  }

  return substitutions;
}

function findShellCommandString(tokens, shellIndex, end) {
  for (let cursor = shellIndex + 1; cursor < end;) {
    const option = tokens[cursor];
    if (option === '--') return null;
    if (/^[+-][oO].+/.test(option)) {
      // zsh accepts named options attached to -o/+o (for example
      // -ocorrect); a "c" in that option name is not the -c command flag.
      cursor += 1;
      continue;
    }
    if (option === '-c'
        || (/^-[^-]+$/.test(option) && option.slice(1).includes('c'))) {
      const commandIndex = cursor + 1;
      if (tokens[commandIndex] === '--' && commandIndex + 1 < end) {
        return tokens[commandIndex + 1];
      }
      return tokens[commandIndex] ?? null;
    }
    if (SHELL_OPTIONS_WITH_VALUES.has(option)) {
      cursor += 2;
      continue;
    }
    if (/^--(?:init-file|rcfile)=/.test(option)
        || /^--[a-z][a-z-]*$/i.test(option)
        || /^[+-][a-zA-Z]+$/.test(option)) {
      cursor += 1;
      continue;
    }
    return null;
  }
  return null;
}

function findExecutableInvocations(command, isExecutable) {
  const withoutHeredocBodies = command.replace(
    /<<-?\s*'?(\w+)'?[\s\S]*?\n\1(\n|$)/g,
    ' HEREDOC ',
  );
  const tokens = tokenizeShell(withoutHeredocBodies);
  const invocations = [];

  for (let start = 0; start < tokens.length;) {
    while (start < tokens.length && COMMAND_SEPARATORS.has(tokens[start])) {
      start += 1;
    }
    if (start >= tokens.length) break;

    let end = start;
    while (end < tokens.length && !COMMAND_SEPARATORS.has(tokens[end])) end += 1;

    let cursor = start;
    const environmentActions = [];
    while (SHELL_COMMAND_PREFIXES.has(tokens[cursor])) cursor += 1;

    const consumeAssignments = () => {
      while (cursor < end) {
        const match = tokens[cursor].match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/s);
        if (!match) break;
        environmentActions.push({ type: 'set', name: match[1], value: match[2] });
        cursor += 1;
      }
    };
    const consumeRedirections = () => {
      while (cursor < end) {
        const match = tokens[cursor].match(
          /^\d*(?:<<<|<<-?|<>|>>|>\||<&|>&|<|>)(.*)$/s,
        );
        if (!match) break;
        cursor += match[1] ? 1 : 2;
      }
    };
    const consumeCommandPrefix = () => {
      let previousCursor;
      do {
        previousCursor = cursor;
        consumeAssignments();
        consumeRedirections();
      } while (cursor !== previousCursor);
    };
    const appendNestedInvocations = (nestedCommand) => {
      for (const nested of findExecutableInvocations(
        nestedCommand ?? '',
        isExecutable,
      )) {
        invocations.push({
          ...nested,
          environmentActions: [
            ...environmentActions,
            ...nested.environmentActions,
          ],
        });
      }
    };

    consumeCommandPrefix();
    let wrapperOnly = false;
    let untrustedArguments = false;
    while (cursor < end) {
      const wrapper = basename(tokens[cursor]).toLowerCase();

      if (wrapper === 'env') {
        cursor += 1;
        while (cursor < end) {
          const option = tokens[cursor];
          if (option === '--') {
            cursor += 1;
            break;
          }
          if (option === '-' || option === '--ignore-environment') {
            environmentActions.push({ type: 'clear' });
            cursor += 1;
            continue;
          }
          if (option === '--unset') {
            environmentActions.push({ type: 'unset', name: tokens[cursor + 1] ?? '' });
            cursor += 2;
            continue;
          }
          if (option.startsWith('--unset=')) {
            environmentActions.push({ type: 'unset', name: option.slice('--unset='.length) });
            cursor += 1;
            continue;
          }
          if (option === '--chdir') {
            cursor += 2;
            continue;
          }
          if (option === '--split-string') {
            appendNestedInvocations(tokens[cursor + 1]);
            cursor += 2;
            continue;
          }
          if (option.startsWith('--split-string=')) {
            appendNestedInvocations(option.slice('--split-string='.length));
            cursor += 1;
            continue;
          }
          if (option.startsWith('--chdir=')) {
            cursor += 1;
            continue;
          }
          if (/^-[^-]/.test(option)) {
            const shortOptions = option.slice(1);
            let consumed = 1;
            let recognized = true;
            for (let optionIndex = 0; optionIndex < shortOptions.length; optionIndex += 1) {
              const shortOption = shortOptions[optionIndex];
              if (shortOption === 'i') {
                environmentActions.push({ type: 'clear' });
                continue;
              }
              if (shortOption === 'u' || shortOption === 'C' || shortOption === 'S') {
                const attachedValue = shortOptions.slice(optionIndex + 1);
                const value = attachedValue || tokens[cursor + 1] || '';
                if (!attachedValue) consumed = 2;
                if (shortOption === 'u') {
                  environmentActions.push({ type: 'unset', name: value });
                } else if (shortOption === 'S') {
                  appendNestedInvocations(value);
                }
                break;
              }
              recognized = false;
              break;
            }
            if (recognized) {
              cursor += consumed;
              continue;
            }
          }
          break;
        }
        consumeCommandPrefix();
        continue;
      }

      if (wrapper === 'command') {
        cursor += 1;
        while (cursor < end && (tokens[cursor] === '--' || tokens[cursor] === '-p')) {
          cursor += 1;
        }
        if (tokens[cursor] === '-v' || tokens[cursor] === '-V') wrapperOnly = true;
        continue;
      }

      if (wrapper === 'nohup') {
        cursor += 1;
        if (tokens[cursor] === '--') cursor += 1;
        continue;
      }

      if (wrapper === 'exec') {
        cursor += 1;
        while (cursor < end) {
          const option = tokens[cursor];
          if (option === '--') {
            cursor += 1;
            break;
          }
          if (option === '-a') {
            cursor += 2;
            continue;
          }
          if (/^-[cl]+$/.test(option)) {
            cursor += 1;
            continue;
          }
          break;
        }
        continue;
      }

      if (wrapper === 'sudo') {
        cursor += 1;
        const longValueOptions = new Set([
          '--chdir', '--close-from', '--group', '--host', '--prompt', '--chroot',
          '--role', '--command-timeout', '--type', '--user',
        ]);
        const shortValueOptions = new Set(['C', 'D', 'g', 'h', 'p', 'R', 'r', 'T', 't', 'u']);
        while (cursor < end) {
          const option = tokens[cursor];
          if (option === '--') {
            cursor += 1;
            break;
          }
          if (longValueOptions.has(option)) {
            cursor += 2;
            continue;
          }
          if (/^--(?:chdir|close-from|group|host|prompt|chroot|role|command-timeout|type|user)=/.test(option)
              ) {
            cursor += 1;
            continue;
          }
          if (/^-[^-]/.test(option)) {
            const shortOptions = option.slice(1);
            let consumed = 1;
            for (let optionIndex = 0; optionIndex < shortOptions.length; optionIndex += 1) {
              if (!shortValueOptions.has(shortOptions[optionIndex])) continue;
              if (!shortOptions.slice(optionIndex + 1)) consumed = 2;
              break;
            }
            cursor += consumed;
            continue;
          }
          if (option.startsWith('--')) {
            cursor += 1;
            continue;
          }
          break;
        }
        consumeCommandPrefix();
        continue;
      }

      if (wrapper === 'time') {
        cursor += 1;
        while (cursor < end) {
          const option = tokens[cursor];
          if (option === '--') {
            cursor += 1;
            break;
          }
          if (option === '-f' || option === '--format'
              || option === '-o' || option === '--output') {
            cursor += 2;
            continue;
          }
          if (option.startsWith('--format=') || option.startsWith('--output=')
              || /^-[fo].+/.test(option) || /^-[ahlpqvV]+$/.test(option)) {
            cursor += 1;
            continue;
          }
          break;
        }
        continue;
      }

      if (wrapper === 'nice') {
        cursor += 1;
        if (tokens[cursor] === '--') cursor += 1;
        if (tokens[cursor] === '-n' || tokens[cursor] === '--adjustment') {
          cursor += 2;
        } else if (/^(?:-\d+|-n.+|--adjustment=)/.test(tokens[cursor] ?? '')) {
          cursor += 1;
        }
        continue;
      }

      if (wrapper === 'timeout') {
        cursor += 1;
        while (cursor < end) {
          const option = tokens[cursor];
          if (option === '--') {
            cursor += 1;
            break;
          }
          if (option === '-k' || option === '--kill-after'
              || option === '-s' || option === '--signal') {
            cursor += 2;
            continue;
          }
          if (option.startsWith('--kill-after=') || option.startsWith('--signal=')) {
            cursor += 1;
            continue;
          }
          if (/^-[^-]/.test(option)) {
            const shortOptions = option.slice(1);
            let consumed = 1;
            for (let optionIndex = 0; optionIndex < shortOptions.length; optionIndex += 1) {
              if (!['k', 's'].includes(shortOptions[optionIndex])) continue;
              if (!shortOptions.slice(optionIndex + 1)) consumed = 2;
              break;
            }
            cursor += consumed;
            continue;
          }
          if (option.startsWith('--')) {
            cursor += 1;
            continue;
          }
          break;
        }
        // GNU timeout's first positional argument is the duration.
        if (cursor < end) cursor += 1;
        continue;
      }

      if (wrapper === 'stdbuf') {
        cursor += 1;
        const stdbufLongOptions = ['input', 'output', 'error'];
        while (cursor < end) {
          const option = tokens[cursor];
          if (option === '--') {
            cursor += 1;
            break;
          }
          const equalsAt = option.indexOf('=');
          const longName = option.startsWith('--')
            ? option.slice(2, equalsAt === -1 ? undefined : equalsAt)
            : '';
          const longMatches = stdbufLongOptions.filter((name) => name.startsWith(longName));
          if (option === '-i' || option === '-o' || option === '-e'
              || (equalsAt === -1 && longName && longMatches.length === 1)) {
            cursor += 2;
            continue;
          }
          if (/^-[ioe].+/.test(option)
              || (equalsAt !== -1 && longName && longMatches.length === 1)) {
            cursor += 1;
            continue;
          }
          break;
        }
        continue;
      }

      if (wrapper === 'xargs') {
        // Stdin can append or substitute connection options after the fixed
        // command tokens, so the effective target is not statically knowable.
        untrustedArguments = true;
        cursor += 1;
        const longValueOptions = new Set([
          '--eof', '--replace', '--max-lines', '--max-args', '--max-procs', '--max-chars',
        ]);
        const shortValueOptions = new Set(['E', 'I', 'L', 'n', 'P', 's']);
        while (cursor < end) {
          const option = tokens[cursor];
          if (option === '--') {
            cursor += 1;
            break;
          }
          if (longValueOptions.has(option)) {
            cursor += 2;
            continue;
          }
          if (/^--(?:eof|replace|max-lines|max-args|max-procs|max-chars)=/.test(option)
              ) {
            cursor += 1;
            continue;
          }
          if (/^-[^-]/.test(option)) {
            const shortOptions = option.slice(1);
            let consumed = 1;
            for (let optionIndex = 0; optionIndex < shortOptions.length; optionIndex += 1) {
              if (!shortValueOptions.has(shortOptions[optionIndex])) continue;
              if (!shortOptions.slice(optionIndex + 1)) consumed = 2;
              break;
            }
            cursor += consumed;
            continue;
          }
          if (option.startsWith('--')) {
            cursor += 1;
            continue;
          }
          break;
        }
        continue;
      }

      if (COMMAND_STRING_SHELLS.has(wrapper)) {
        const nestedCommand = findShellCommandString(tokens, cursor, end);
        if (nestedCommand !== null) appendNestedInvocations(nestedCommand);
        // Remaining tokens belong to the shell's script/command arguments;
        // none of them are a direct executable in this outer command.
        wrapperOnly = true;
        break;
      }

      break;
    }

    const shellFunctionDefinition = tokens[end] === '('
      && tokens[end + 1] === ')'
      && tokens[end + 2] === '{';
    if (!wrapperOnly && !shellFunctionDefinition
        && cursor < end && isExecutable(tokens[cursor])) {
      invocations.push({
        tokens,
        index: cursor,
        end,
        environmentActions,
        untrustedArguments,
      });
    }

    start = end + 1;
  }

  for (const substitution of extractExecutableSubstitutions(withoutHeredocBodies)) {
    invocations.push(...findExecutableInvocations(substitution, isExecutable));
  }

  return invocations;
}

function findPsqlInvocations(command) {
  return findExecutableInvocations(command, isPsqlExecutable);
}

function resolveRmLongOption(name) {
  const matches = RM_LONG_OPTIONS.filter((option) =>
    option === name || option.startsWith(name));
  return matches.length === 1 ? matches[0] : null;
}

function isAllowedRecursiveDeleteTarget(target) {
  const normalized = String(target).replaceAll('\\', '/');
  if (!normalized || /(^|\/)\.\.(\/|$)/.test(normalized)) return false;

  const tempVariable = normalized.match(/^(?:\$TMPDIR|\$\{TMPDIR\})(.*)$/);
  if (tempVariable && /^(?:\/|$)/.test(tempVariable[1])) {
    return !/[$`]/.test(tempVariable[1]);
  }
  // A safe-looking fallback does not make an unresolved variable safe:
  // ${TARGET:-/tmp/scratch} may resolve to an arbitrary non-temp directory.
  if (/[$`]/.test(normalized)) return false;
  if (/\/tmp(?:\/|$)/.test(normalized)) return true;
  if (/(^|\/)AppData\/Local\/Temp(?:\/|$)/i.test(normalized)) return true;
  return /(^|\/)(?:node_modules|\.dart_tool|coverage)(?:\/|$)/.test(normalized);
}

function isUnsafeRecursiveForceDelete({
  tokens, index, end, untrustedArguments,
}) {
  let recursive = false;
  let force = false;
  let optionsEnded = false;
  const targets = [];

  for (let cursor = index + 1; cursor < end; cursor += 1) {
    const token = tokens[cursor];
    const redirection = token.match(
      /^\d*(?:<<<|<<-?|<>|>>|>\||<&|>&|<|>)(.*)$/s,
    );
    if (redirection) {
      if (!redirection[1]) cursor += 1;
      continue;
    }

    if (!optionsEnded && token === '--') {
      optionsEnded = true;
      continue;
    }
    if (!optionsEnded && token.startsWith('--') && token.length > 2) {
      const equalsAt = token.indexOf('=');
      const name = token.slice(2, equalsAt === -1 ? undefined : equalsAt);
      const option = resolveRmLongOption(name);
      recursive ||= option === 'recursive';
      force ||= option === 'force';
      continue;
    }
    if (!optionsEnded && /^-[^-]/.test(token)) {
      const shortOptions = token.slice(1);
      recursive ||= shortOptions.includes('r') || shortOptions.includes('R');
      force ||= shortOptions.includes('f');
      continue;
    }
    targets.push(token);
  }

  if (!recursive || !force) return false;
  if (untrustedArguments) return true;
  return targets.some((target) => !isAllowedRecursiveDeleteTarget(target));
}

function invocationArguments({ tokens, index, end }) {
  const args = [];
  for (let cursor = index + 1; cursor < end; cursor += 1) {
    const redirection = tokens[cursor].match(
      /^\d*(?:<<<|<<-?|<>|>>|>\||<&|>&|<|>)(.*)$/s,
    );
    if (redirection) {
      if (!redirection[1]) cursor += 1;
      continue;
    }
    args.push(tokens[cursor]);
  }
  return args;
}

function runsHostedSupabase(command) {
  const candidates = findExecutableInvocations(command, (value) =>
    ['supabase', 'node', 'pnpm', 'npx', 'check-supabase-advisor.mjs']
      .includes(basename(value).toLowerCase()));
  return candidates.some((invocation) => {
    let executable = basename(invocation.tokens[invocation.index]).toLowerCase();
    let args = invocationArguments(invocation);
    if (executable === 'pnpm' || executable === 'npx') {
      if (executable === 'pnpm') {
        const runner = args.findIndex((arg) => arg === 'exec' || arg === 'dlx');
        if (runner < 0) return false;
        args = args.slice(runner + 1);
      }
      while (args[0]?.startsWith('-')) {
        const option = args.shift();
        if (['--package', '-p', '--cache', '--registry'].includes(option)) args.shift();
      }
      executable = basename(args.shift() ?? '').toLowerCase();
    }
    if (executable === 'check-supabase-advisor.mjs') return true;
    if (executable === 'node') {
      return args.some((arg) => /(?:^|\/)scripts\/check-supabase-advisor\.mjs$/.test(arg));
    }
    if (!/^supabase(?:@[^/]+)?$/.test(executable)) return false;
    if (invocation.untrustedArguments) return true;
    if (args.some((arg) => /^--(?:linked|project-ref)(?:=|$)/.test(arg))) return true;
    // Match adjacent subcommands even when global options precede them.
    return args.some((arg, index) =>
      ['link', 'projects'].includes(arg)
      || (arg === 'db' && ['push', 'pull', 'remote'].includes(args[index + 1]))
      || (arg === 'functions' && args[index + 1] === 'deploy')
      || (arg === 'secrets' && ['set', 'unset', 'list'].includes(args[index + 1]))
      || (arg === 'inspect' && args[index + 1] === 'db'));
  });
}

function resolveGitLongOption(arg, options) {
  if (!arg.startsWith('--') || arg === '--') return null;
  const rawName = arg.slice(2).split('=', 1)[0];
  if (options.includes(rawName)) return { name: rawName, negated: false };

  const negated = rawName.startsWith('no-');
  const name = negated ? rawName.slice(3) : rawName;
  if (options.includes(name)) return { name, negated };
  const matches = options.filter((option) => option.startsWith(name));
  return matches.length === 1 ? { name: matches[0], negated } : null;
}

function recordInlineGitAlias(aliases, value) {
  const match = String(value).match(/^alias\.([^=]+)=(.*)$/is);
  if (match) aliases.set(match[1].toLowerCase(), match[2]);
}

function recordEnvironmentGitAlias(aliases, value) {
  const match = String(value).match(/^alias\.([^=]+)=/i);
  if (match) aliases.set(match[1].toLowerCase(), null);
}

function expandInlineGitAlias(command, args, aliases) {
  const seen = new Set();
  let expandedCommand = command;
  let expandedArgs = args;

  while (aliases.has(expandedCommand)) {
    if (seen.has(expandedCommand)) {
      return { command: 'unsafe-alias', args: [], untrustedArguments: true };
    }
    seen.add(expandedCommand);
    const configuredAlias = aliases.get(expandedCommand);
    if (typeof configuredAlias !== 'string') {
      return { command: 'unsafe-alias', args: [], untrustedArguments: true };
    }
    const aliasValue = configuredAlias.trim();
    if (aliasValue.startsWith('!')) {
      return { command: 'unsafe-alias', args: [], untrustedArguments: true };
    }
    const aliasTokens = tokenizeShell(aliasValue);
    if (aliasTokens.length === 0
        || aliasTokens[0].startsWith('-')
        || aliasTokens.some((token) => COMMAND_SEPARATORS.has(token))) {
      return { command: 'unsafe-alias', args: [], untrustedArguments: true };
    }
    expandedCommand = basename(aliasTokens[0]).toLowerCase();
    expandedArgs = [...aliasTokens.slice(1), ...expandedArgs];
  }

  return { command: expandedCommand, args: expandedArgs };
}

function parseGitInvocation(invocation) {
  const invocationArgs = invocationArguments(invocation);
  const aliases = new Map();
  let hookPathOverride = false;
  let cursor = 0;

  while (cursor < invocationArgs.length) {
    const option = invocationArgs[cursor];
    if (option === '--') {
      cursor += 1;
      break;
    }
    if (GIT_TERMINAL_GLOBAL_OPTIONS.has(option)
        || option.startsWith('--list-cmds=')) return null;
    if (option.startsWith('--exec-path=')) {
      cursor += 1;
      continue;
    }
    if (GIT_GLOBAL_OPTIONS_WITH_VALUES.has(option)) {
      if (cursor + 1 >= invocationArgs.length) return null;
      if (option === '-c') recordInlineGitAlias(aliases, invocationArgs[cursor + 1]);
      if (option === '-c' && /^core\.hookspath=/i.test(invocationArgs[cursor + 1])) {
        hookPathOverride = true;
      }
      if (option === '--config-env') {
        recordEnvironmentGitAlias(aliases, invocationArgs[cursor + 1]);
        if (/^core\.hookspath=/i.test(invocationArgs[cursor + 1])) {
          hookPathOverride = true;
        }
      }
      cursor += 2;
      continue;
    }
    if (/^-c.+/.test(option)) {
      recordInlineGitAlias(aliases, option.slice(2));
      if (/^core\.hookspath=/i.test(option.slice(2))) hookPathOverride = true;
      cursor += 1;
      continue;
    }
    if (option.startsWith('--config-env=')) {
      recordEnvironmentGitAlias(aliases, option.slice('--config-env='.length));
      if (/^core\.hookspath=/i.test(option.slice('--config-env='.length))) {
        hookPathOverride = true;
      }
      cursor += 1;
      continue;
    }
    if (/^-C.+/.test(option)
        || /^--(?:git-dir|work-tree|namespace|super-prefix|attr-source)=/.test(option)) {
      cursor += 1;
      continue;
    }
    if (GIT_GLOBAL_FLAGS.has(option)) {
      cursor += 1;
      continue;
    }
    if (option.startsWith('-')) return null;
    break;
  }

  if (cursor >= invocationArgs.length) return null;
  const expanded = expandInlineGitAlias(
    basename(invocationArgs[cursor]).toLowerCase(),
    invocationArgs.slice(cursor + 1),
    aliases,
  );
  return {
    ...expanded,
    environmentActions: invocation.environmentActions,
    hookPathOverride,
    untrustedArguments: expanded.untrustedArguments
      || invocation.untrustedArguments,
  };
}

function environmentDisablesHusky(actions) {
  let husky;
  for (const action of actions) {
    if (action.type === 'clear') husky = undefined;
    if (action.type === 'unset' && action.name === 'HUSKY') husky = undefined;
    if (action.type === 'set' && action.name === 'HUSKY') husky = action.value;
  }
  return husky === '0';
}

function hasActiveGitOption(args, longOptions, shortOptions = '') {
  let optionsEnded = false;
  for (let cursor = 0; cursor < args.length; cursor += 1) {
    const arg = args[cursor];
    if (!optionsEnded && arg === '--') {
      optionsEnded = true;
      continue;
    }
    if (optionsEnded) continue;
    if (longOptions.has(arg)) return true;
    if (/^-[^-]/.test(arg)
        && [...arg.slice(1)].some((flag) => shortOptions.includes(flag))) {
      return true;
    }
  }
  return false;
}

function parseShortOptionCluster(arg, valueOptions = '') {
  const flags = [];
  const cluster = arg.slice(1);
  for (let index = 0; index < cluster.length; index += 1) {
    const flag = cluster[index];
    if (valueOptions.includes(flag)) {
      return {
        flags,
        valueOption: flag,
        hasAttachedValue: index + 1 < cluster.length,
      };
    }
    flags.push(flag);
  }
  return { flags, valueOption: null, hasAttachedValue: false };
}

function gitRestoreOverwritesWorktree({ args, untrustedArguments }) {
  if (untrustedArguments) return true;
  let optionsEnded = false;
  let staged = false;
  let worktree = false;
  let pathSeen = false;

  for (let cursor = 0; cursor < args.length; cursor += 1) {
    const arg = args[cursor];
    if (!optionsEnded && arg === '--') {
      optionsEnded = true;
      continue;
    }
    if (optionsEnded) {
      pathSeen = true;
      continue;
    }
    if (arg.startsWith('--')) {
      const option = resolveGitLongOption(arg, GIT_RESTORE_LONG_OPTIONS);
      if (!option) continue;
      if (option.name === 'staged') staged = !option.negated;
      if (option.name === 'worktree') worktree = !option.negated;
      if (option.name === 'pathspec-from-file' && !option.negated) {
        pathSeen = true;
      }
      if (!arg.includes('=') && !option.negated
          && ['source', 'conflict', 'pathspec-from-file'].includes(option.name)) {
        cursor += 1;
      }
      continue;
    }
    if (/^-[^-]/.test(arg)) {
      const shortOptions = parseShortOptionCluster(arg, 's');
      staged ||= shortOptions.flags.includes('S');
      worktree ||= shortOptions.flags.includes('W')
        || shortOptions.flags.includes('2')
        || shortOptions.flags.includes('3');
      if (shortOptions.valueOption && !shortOptions.hasAttachedValue) cursor += 1;
      continue;
    }
    if (!arg.startsWith('--')) pathSeen = true;
  }

  return pathSeen && (worktree || !staged);
}

function gitCheckoutOverwritesWorktree({ args, untrustedArguments }) {
  if (untrustedArguments) return true;

  let optionsEnded = false;
  let explicitPathMode = false;
  let force = false;
  let patchMode = false;
  let positionalCount = 0;

  for (let cursor = 0; cursor < args.length; cursor += 1) {
    const arg = args[cursor];
    if (!optionsEnded && arg === '--') {
      optionsEnded = true;
      explicitPathMode = cursor + 1 < args.length;
      continue;
    }
    if (optionsEnded) {
      positionalCount += 1;
      continue;
    }
    if (arg.startsWith('--')) {
      const option = resolveGitLongOption(arg, GIT_CHECKOUT_LONG_OPTIONS);
      if (!option) continue;
      if (option.name === 'force') force = !option.negated;
      if (option.name === 'patch') patchMode = !option.negated;
      if (['ours', 'theirs', 'conflict', 'pathspec-from-file'].includes(option.name)
          && !option.negated) explicitPathMode = true;
      if (!arg.includes('=') && !option.negated
          && ['orphan', 'conflict', 'pathspec-from-file'].includes(option.name)) {
        cursor += 1;
      }
      continue;
    }
    if (/^-[^-]/.test(arg)) {
      const shortOptions = parseShortOptionCluster(arg, 'bB');
      force ||= shortOptions.flags.includes('f');
      patchMode ||= shortOptions.flags.includes('p');
      explicitPathMode ||= shortOptions.flags.includes('2')
        || shortOptions.flags.includes('3');
      if (shortOptions.valueOption && !shortOptions.hasAttachedValue) cursor += 1;
      continue;
    }
    if (!arg.startsWith('-')) positionalCount += 1;
  }

  // A single positional can be either a branch or a path (`git checkout X`).
  // Static parsing cannot disambiguate it, so use `git switch X` for branches.
  return force || explicitPathMode || patchMode || positionalCount >= 1;
}

function protectedPushDestination(refspec) {
  const withoutForce = refspec.startsWith('+') ? refspec.slice(1) : refspec;
  if (withoutForce === ':') return true;
  const separator = withoutForce.indexOf(':');
  const destination = separator === -1
    ? withoutForce
    : withoutForce.slice(separator + 1);
  const shortDestination = destination.replace(/^refs\/heads\//, '');
  if (shortDestination === 'HEAD' || shortDestination === '@') return true;
  if (PROTECTED_GIT_BRANCHES.has(shortDestination)) return true;
  if (!shortDestination.includes('*')) return false;
  const escapedPattern = shortDestination
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replaceAll('*', '.*');
  const destinationPattern = new RegExp(`^${escapedPattern}$`);
  return [...PROTECTED_GIT_BRANCHES].some((branch) =>
    destinationPattern.test(branch));
}

function gitPushRewritesProtectedBranch({ args, untrustedArguments }) {
  if (untrustedArguments) return true;
  let optionsEnded = false;
  const forceOptions = new Set();
  let deleteRefs = false;
  let mirror = false;
  let pushAll = false;
  let pushTags = false;
  let dryRun = false;
  let repositoryFromOption = false;
  const positionals = [];
  const valueOptions = new Set([
    '--repo', '--recurse-submodules', '--receive-pack', '--exec',
    '--push-option', '--server-option', '-o',
  ]);

  for (let cursor = 0; cursor < args.length; cursor += 1) {
    const arg = args[cursor];
    if (!optionsEnded && arg === '--') {
      optionsEnded = true;
      continue;
    }
    if (!optionsEnded && arg.startsWith('--')) {
      const option = resolveGitLongOption(arg, GIT_PUSH_LONG_OPTIONS);
      if (!option) continue;
      if (['force', 'force-with-lease'].includes(option.name)) {
        if (option.negated) forceOptions.delete(option.name);
        else forceOptions.add(option.name);
      }
      if (option.name === 'delete') deleteRefs = !option.negated;
      if (option.name === 'mirror') mirror = !option.negated;
      if (option.name === 'all' || option.name === 'branches') {
        pushAll = !option.negated;
      }
      if (option.name === 'tags') pushTags = !option.negated;
      if (option.name === 'dry-run') dryRun = !option.negated;
      if (valueOptions.has(`--${option.name}`) && !option.negated) {
        repositoryFromOption ||= option.name === 'repo';
        if (!arg.includes('=')) cursor += 1;
      }
      continue;
    }
    if (!optionsEnded && /^-[^-]/.test(arg)) {
      const shortOptions = parseShortOptionCluster(arg, 'o');
      if (shortOptions.flags.includes('f')) forceOptions.add('force');
      deleteRefs ||= shortOptions.flags.includes('d');
      dryRun ||= shortOptions.flags.includes('n');
      if (shortOptions.valueOption && !shortOptions.hasAttachedValue) cursor += 1;
      continue;
    }
    positionals.push(arg);
  }

  if (dryRun) return false;
  const force = forceOptions.size > 0;
  if (mirror || (force && pushAll)) return true;
  const refspecs = repositoryFromOption ? positionals : positionals.slice(1);
  if (force && refspecs.length === 0) return !pushTags;
  return refspecs.some((refspec) => {
    const forcedRefspec = refspec.startsWith('+');
    const deleteRefspec = refspec.replace(/^\+/, '').startsWith(':');
    return (force || deleteRefs || forcedRefspec || deleteRefspec)
      && protectedPushDestination(refspec);
  });
}

function gitStashMutatesWorktree({ args, untrustedArguments }) {
  if (untrustedArguments) return true;
  let action = null;
  let optionsEnded = false;

  for (let cursor = 0; cursor < args.length; cursor += 1) {
    const arg = args[cursor];
    if (!optionsEnded && arg === '--') {
      optionsEnded = true;
      continue;
    }
    if (optionsEnded) continue;
    if (arg === '--message' || arg === '--pathspec-from-file') {
      cursor += 1;
      continue;
    }
    if (arg.startsWith('--message=') || arg.startsWith('--pathspec-from-file=')) {
      continue;
    }
    if (/^-[^-]/.test(arg)) {
      if (arg === '-h') return false;
      const shortOptions = parseShortOptionCluster(arg, 'm');
      if (shortOptions.flags.includes('h')) return false;
      if (shortOptions.valueOption && !shortOptions.hasAttachedValue) cursor += 1;
      continue;
    }
    if (arg === '--help') return false;
    action ??= arg;
  }
  return action !== 'list' && action !== 'show';
}

function gitResetDiscardsWork({ args, untrustedArguments }) {
  if (untrustedArguments) return true;
  let optionsEnded = false;
  let mode = null;
  for (let cursor = 0; cursor < args.length; cursor += 1) {
    const arg = args[cursor];
    if (!optionsEnded && arg === '--') {
      optionsEnded = true;
      continue;
    }
    if (optionsEnded || !arg.startsWith('--')) continue;
    const option = resolveGitLongOption(arg, GIT_RESET_LONG_OPTIONS);
    if (option && ['mixed', 'soft', 'hard', 'merge', 'keep'].includes(option.name)) {
      mode = option.negated ? null : option.name;
    }
    if (option?.name === 'pathspec-from-file'
        && !option.negated && !arg.includes('=')) cursor += 1;
  }
  return ['hard', 'merge', 'keep'].includes(mode);
}

function gitCleanDeletesFiles({ args, untrustedArguments }) {
  if (untrustedArguments) return true;
  let optionsEnded = false;
  let dryRun = false;
  let help = false;
  for (let cursor = 0; cursor < args.length; cursor += 1) {
    const arg = args[cursor];
    if (!optionsEnded && arg === '--') {
      optionsEnded = true;
      continue;
    }
    if (optionsEnded) continue;
    if (arg.startsWith('--')) {
      const option = resolveGitLongOption(arg, GIT_CLEAN_LONG_OPTIONS);
      if (!option) continue;
      if (option.name === 'dry-run') dryRun = !option.negated;
      if (option.name === 'help') help = !option.negated;
      if (option.name === 'exclude' && !arg.includes('=')) cursor += 1;
      continue;
    }
    if (/^-[^-]/.test(arg)) {
      const shortOptions = parseShortOptionCluster(arg, 'e');
      dryRun ||= shortOptions.flags.includes('n');
      help ||= shortOptions.flags.includes('h');
      if (shortOptions.valueOption && !shortOptions.hasAttachedValue) cursor += 1;
    }
  }
  // clean.requireForce can be disabled in repository or user configuration,
  // so only a dry-run or help invocation is statically guaranteed not to delete.
  return !dryRun && !help;
}

function isLocalHost(value) {
  return LOCAL_SQL_HOSTS.has(String(value).replace(/^\[|\]$/g, '').toLowerCase());
}

function parseLibpqKeywords(value) {
  const entries = [];
  let cursor = 0;
  let malformed = false;

  while (cursor < value.length) {
    while (/\s/.test(value[cursor] ?? '')) cursor += 1;
    if (cursor >= value.length) break;

    const keyStart = cursor;
    while (cursor < value.length && !/[\s=]/.test(value[cursor])) cursor += 1;
    const key = value.slice(keyStart, cursor).toLowerCase();
    while (/\s/.test(value[cursor] ?? '')) cursor += 1;
    if (value[cursor] !== '=') {
      while (cursor < value.length && !/\s/.test(value[cursor])) cursor += 1;
      continue;
    }
    cursor += 1;
    while (/\s/.test(value[cursor] ?? '')) cursor += 1;

    let parsedValue = '';
    const quote = value[cursor] === "'" || value[cursor] === '"'
      ? value[cursor++]
      : null;
    let closed = !quote;
    while (cursor < value.length) {
      const char = value[cursor];
      if (char === '\\') {
        cursor += 1;
        if (cursor >= value.length) {
          malformed = true;
          break;
        }
        parsedValue += value[cursor++];
        continue;
      }
      if (quote ? char === quote : /\s/.test(char)) {
        if (quote) cursor += 1;
        closed = true;
        break;
      }
      parsedValue += char;
      cursor += 1;
    }
    if (!closed) malformed = true;
    entries.push({ key, value: parsedValue });
  }

  return { entries, malformed };
}

function inspectLibpqTarget(value) {
  const hosts = [];
  let ambiguous = false;
  const uriMatches = value.match(/postgres(?:ql)?:\/\/[^\s]+/gi) ?? [];

  for (const rawUri of uriMatches) {
    try {
      const uri = new URL(rawUri);
      hosts.push(uri.hostname);
      for (const name of ['host', 'hostaddr']) {
        for (const queryHost of uri.searchParams.getAll(name)) {
          if (queryHost) hosts.push(queryHost);
          else ambiguous = true;
        }
      }
      if (uri.searchParams.getAll('service').some(Boolean)) ambiguous = true;
    } catch {
      ambiguous = true;
    }
  }

  const keywordTarget = parseLibpqKeywords(value);
  const keywordHosts = keywordTarget.entries
    .filter(({ key }) => key === 'host' || key === 'hostaddr')
    .map((entry) => entry.value);
  hosts.push(...keywordHosts);
  if (keywordTarget.entries.some(({ key }) => key === 'service')) {
    // pg_service.conf can supply a host that is invisible in this command.
    ambiguous = true;
  }
  if (keywordTarget.malformed
      && keywordTarget.entries.some(({ key }) =>
        key === 'host' || key === 'hostaddr' || key === 'service')) ambiguous = true;
  if (/\$|`/.test(value)) {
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
function hasOnlyExplicitlyLocalPsqlTargets(command, invocations = findPsqlInvocations(command)) {
  if (invocations.length === 0) return false;

  return invocations.every(({
    tokens, index, end, environmentActions, untrustedArguments,
  }) => {
    const hosts = [];
    let ambiguous = Boolean(untrustedArguments);
    let databaseSeen = false;
    let optionsEnded = false;

    const addTarget = (value) => {
      const target = inspectLibpqTarget(value ?? '');
      hosts.push(...target.hosts);
      ambiguous ||= target.ambiguous;
    };
    const addHost = (value) => {
      if (!value || /\$|`/.test(value)) {
        ambiguous = true;
        return;
      }
      hosts.push(value);
    };

    // Apply wrapper/assignment effects to the inherited libpq environment in
    // shell order. Environment names are case-sensitive on supported hosts.
    const connectionEnvironment = new Map();
    for (const name of ['PGHOST', 'PGHOSTADDR', 'PGDATABASE', 'PGSERVICE']) {
      if (process.env[name] !== undefined) {
        connectionEnvironment.set(name, process.env[name]);
      }
    }
    for (const action of environmentActions) {
      if (action.type === 'clear') {
        connectionEnvironment.clear();
      } else if (action.type === 'unset') {
        connectionEnvironment.delete(action.name);
      } else if (action.type === 'set'
          && ['PGHOST', 'PGHOSTADDR', 'PGDATABASE', 'PGSERVICE'].includes(action.name)) {
        connectionEnvironment.set(action.name, action.value);
      }
    }
    for (const name of ['PGHOST', 'PGHOSTADDR']) {
      const value = connectionEnvironment.get(name);
      if (value) addHost(value);
    }
    const environmentDatabase = connectionEnvironment.get('PGDATABASE');
    if (environmentDatabase) addTarget(environmentDatabase);
    if (connectionEnvironment.get('PGSERVICE')) ambiguous = true;

    for (let cursor = index + 1; cursor < end; cursor += 1) {
      const token = tokens[cursor];
      const redirection = token.match(
        /^\d*(?:<<<|<<-?|<>|>>|>\||<&|>&|<|>)(.*)$/s,
      );
      if (redirection) {
        if (!redirection[1]) cursor += 1;
        continue;
      }

      if (!optionsEnded && token === '--') {
        optionsEnded = true;
        continue;
      }
      if (!optionsEnded && token.startsWith('--') && token.length > 2) {
        const equalsAt = token.indexOf('=');
        const name = token.slice(2, equalsAt === -1 ? undefined : equalsAt);
        const option = resolvePsqlLongOption(name);
        if (!option) continue;
        let value = equalsAt === -1 ? undefined : token.slice(equalsAt + 1);
        if (option.takesValue && equalsAt === -1) {
          value = tokens[cursor + 1];
          cursor += 1;
        }
        if (option.target === 'database') {
          addTarget(value);
          databaseSeen = true;
        } else if (option.target === 'host') {
          addHost(value);
        }
        continue;
      }
      if (!optionsEnded && /^-[^-]/.test(token)) {
        const shortOptions = token.slice(1);
        for (let optionIndex = 0; optionIndex < shortOptions.length; optionIndex += 1) {
          const option = shortOptions[optionIndex];
          if (!PSQL_SHORT_OPTIONS_WITH_VALUES.has(option)) continue;
          let value = shortOptions.slice(optionIndex + 1);
          if (!value) {
            value = tokens[cursor + 1];
            cursor += 1;
          }
          if (option === 'd') {
            addTarget(value);
            databaseSeen = true;
          } else if (option === 'h') {
            addHost(value);
          }
          break;
        }
        continue;
      }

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
  const psqlInvocations = findPsqlInvocations(cmd);
  const runsPsql = psqlInvocations.length > 0;
  const explicitlyLocalSqlTarget = hasOnlyExplicitlyLocalPsqlTargets(
    cmd,
    psqlInvocations,
  );
  const rmInvocations = findExecutableInvocations(cmd, isRmExecutable);
  const gitInvocations = findExecutableInvocations(cmd, isGitExecutable)
    .map(parseGitInvocation)
    .filter(Boolean);

  // Recursive forced deletes are allowed only when every resolved target is a
  // disposable temp/build path. A safe target in another command must never
  // exempt an unsafe deletion elsewhere in the payload.
  if (rmInvocations.some(isUnsafeRecursiveForceDelete)) {
    deny('rm -rf outside temp/build dirs needs a human');
  }
  if (runsHostedSupabase(cmd)) {
    deny('hosted Supabase project access (owner rule: never touched by an agent) needs a human');
  }
  if (gitInvocations.some(({ command }) => command === 'unsafe-alias')) {
    deny('inline git alias expansion is not statically safe');
  }
  // force-push to protected branches
  if (gitInvocations.some((invocation) =>
    invocation.command === 'push'
      && gitPushRewritesProtectedBranch(invocation))) {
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
  if (gitInvocations.some((invocation) =>
    invocation.command === 'stash' && gitStashMutatesWorktree(invocation))) {
    deny('git stash discards EVERY uncommitted change in the shared working tree (including other agents\' in-flight edits) — commit or edit files directly instead');
  }
  if (gitInvocations.some((invocation) =>
    invocation.command === 'reset' && gitResetDiscardsWork(invocation))) {
    deny('git reset --hard/--merge discards uncommitted work in the shared tree — needs a human');
  }
  if (gitInvocations.some((invocation) =>
    (invocation.command === 'checkout' && gitCheckoutOverwritesWorktree(invocation))
      || (invocation.command === 'restore' && gitRestoreOverwritesWorktree(invocation)))) {
    deny('git checkout/restore overwrites uncommitted work — needs a human');
  }
  if (gitInvocations.some((invocation) =>
    invocation.command === 'clean' && gitCleanDeletesFiles(invocation))) {
    deny('git clean deletes untracked files (new source + test files) — needs a human');
  }

  // history rewrites / hook bypass
  if (gitInvocations.some(({ command }) =>
    command === 'filter-repo' || command === 'filter-branch')) {
    deny('git history rewrite');
  }
  if (gitInvocations.some(({ command, args, environmentActions, hookPathOverride }) =>
    (command === 'commit' || command === 'push')
      && (
        hasActiveGitOption(args, new Set(['--no-verify']))
        || (command === 'commit' && hasActiveGitOption(args, new Set(), 'n'))
        || hookPathOverride
        || environmentDisablesHusky(environmentActions)
      ))) {
    deny('git hook bypass (--no-verify/-n/HUSKY=0/core.hooksPath)');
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
