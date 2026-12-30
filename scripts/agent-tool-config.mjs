/** INV-SEC-127: inspect tracked agent configuration; never start its tools. */
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, isAbsolute, join, relative, resolve, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const AGENT_PATH =
  /(^|\/)(\.mcp\.json$|\.(?:codex|cursor|gemini|hermes)\/|mcp[^/]*\.(?:json|toml|ya?ml)$)/;
const FORMATS = new Set(['.json', '.toml', '.yaml', '.yml']);
const NUMBER = '(?:0|[1-9]\\d*)';
const PRERELEASE = `(?:${NUMBER}|[0-9A-Za-z-]*[A-Za-z-][0-9A-Za-z-]*)`;
const EXACT = `${NUMBER}\\.${NUMBER}\\.${NUMBER}(?:-${PRERELEASE}(?:\\.${PRERELEASE})*)?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?`;
const NPM_PIN = new RegExp(`^(?:@[a-z0-9_.-]+/)?[a-z0-9_.-]+@${EXACT}$`);
const PYTHON_PIN = new RegExp(`^[a-zA-Z0-9_.-]+==${EXACT}$`);
const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);

// Reuse the exact parser overrides already declared in package.json and locked
// in pnpm-lock.yaml, as check-override-runtime-compat.mjs does. No download or
// fallback parser: an unavailable parser is a gate failure, not a clean scan.
function parser(name) {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const version = manifest.pnpm.overrides[name === 'smol-toml' ? 'smol-toml@<=1.8.0' : name];
  if (!new RegExp(`^${EXACT}$`).test(version)) throw new Error(`parser ${name} is not pinned`);
  return require(join(ROOT, `node_modules/.pnpm/${name}@${version}/node_modules/${name}`));
}

function parse(path, source) {
  switch (extname(path)) {
    case '.json':
      return JSON.parse(source);
    case '.toml':
      return parser('smol-toml').parse(source);
    default:
      return parser('js-yaml').load(source);
  }
}

function words(source) {
  // This is deliberately a restricted static command grammar, not a shell.
  // Reject escapes, expansion and composition rather than guessing their effect.
  if (/[\\`$;&|<>(){}\r\n*?~!#]/.test(source))
    throw new Error('shell escaping, expansion or composition cannot be verified');
  const tokens = [];
  let token = '';
  let quote = '';
  let started = false;
  for (const char of source) {
    if (quote) {
      if (char === quote) quote = '';
      else token += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      started = true;
    } else if (/\s/.test(char)) {
      if (started) tokens.push(token);
      token = '';
      started = false;
    } else {
      token += char;
      started = true;
    }
  }
  if (quote) throw new Error('unterminated shell quote cannot be verified');
  if (started) tokens.push(token);
  return tokens;
}

const binaryName = (command) =>
  command
    .split(/[\\/]/)
    .at(-1)
    .replace(/\.(?:cmd|exe)$/i, '');

function containedPath(path, root, cwd = root) {
  const fail = () => {
    throw new Error(`repository containment cannot be verified: ${String(path)}`);
  };
  if (typeof path !== 'string' || !path.trim() || path.includes('\0') || /[$`~]/.test(path)) fail();
  if (win32.isAbsolute(path) && !isAbsolute(path)) fail();
  const inside = (base, candidate) => {
    const difference = relative(base, candidate).replace(/\\/g, '/');
    return difference !== '..' && !difference.startsWith('../') && !isAbsolute(difference);
  };
  // Missing leaves are OK for static inspection, but their nearest existing
  // ancestor must resolve safely; dangling links and unreadable paths fail.
  const physical = (candidate) => {
    let ancestor = candidate;
    while (true) {
      try {
        lstatSync(ancestor);
        break;
      } catch (error) {
        if (error.code !== 'ENOENT' || ancestor === dirname(ancestor)) fail();
        ancestor = dirname(ancestor);
      }
    }
    try {
      return resolve(realpathSync(ancestor), relative(ancestor, candidate));
    } catch {
      fail();
    }
  };
  const boundary = realpathSync(root);
  let cursor = physical(cwd);
  let suffix = path.replace(/\\/g, '/');
  if (isAbsolute(path)) {
    const prefix = [root, boundary]
      .map((base) => base.replace(/\\/g, '/'))
      .find((base) => suffix === base || suffix.startsWith(`${base}/`));
    if (!prefix) fail();
    suffix = suffix.slice(prefix.length);
    cursor = boundary;
  }
  if (!inside(boundary, cursor)) fail();
  // Resolve each component BEFORE consuming '..'; normalizing the entire path
  // first would hide a symlink/../ escape from the real execution path.
  for (const component of suffix.split('/').filter(Boolean)) {
    cursor = physical(resolve(cursor, component));
    if (!inside(boundary, cursor)) fail();
  }
  return cursor;
}

function unsupported(detail) {
  throw new Error(`unsupported launcher form: ${detail}`);
}

function fetchInvocation(argv, root, cwd) {
  const binary = binaryName(argv[0]);
  if (['npx', 'uvx'].includes(binary)) return { start: 1, options: [], binary, cwd };
  const subcommands = binary === 'npm' ? ['exec', 'x'] : ['dlx'];
  const directories = { npm: ['--prefix'], pnpm: ['--dir', '-C'], yarn: ['--cwd'] }[binary];
  const booleans =
    binary === 'npm' ? ['-y', '--yes', '-q', '--quiet', '--no-install'] : ['-q', '--quiet'];
  const options = [];
  for (let next = 1; next < argv.length; next += 1) {
    const token = argv[next];
    if (subcommands.includes(token)) return { start: next + 1, options, binary, cwd };
    if (booleans.includes(token)) {
      options.push(token);
    } else if (directories.includes(token.split('=')[0])) {
      const directory = token.includes('=') ? token.slice(token.indexOf('=') + 1) : argv[++next];
      if (!directory || directory.startsWith('-')) {
        unsupported(`unverifiable runner directory: ${token}`);
      }
      cwd = containedPath(directory, root, cwd);
    } else {
      unsupported(`${binary} global option or subcommand ${token}`);
    }
  }
  unsupported(`${binary} subcommand is missing`);
}

function fetchProblems(argv, root, cwd) {
  const problems = [];
  const runner = fetchInvocation(argv, root, cwd);
  const { binary } = runner;
  const npm = binary === 'npm';
  const tokens = [...runner.options, ...argv.slice(runner.start)];
  const python = binary === 'uvx';
  const packages = python ? ['--from'] : ['-p', '--package'];
  const booleans = ['npx', 'npm'].includes(binary)
    ? ['-y', '--yes', '-q', '--quiet']
    : ['pnpm', 'yarn'].includes(binary)
      ? ['-q', '--quiet']
      : [];
  let packageFlag = false;
  let localOnly = false;
  let fetchEnabled = false;
  let found = false;
  let commandFound = false;
  const checkCommand = (command) => {
    if (!command) unsupported(`${binary} command is missing`);
    commandFound = true;
    if ((localOnly || packageFlag) && /[\\/]/.test(command))
      containedPath(command, root, runner.cwd);
  };
  const checkPin = (spec) => {
    found = true;
    if (!(python ? PYTHON_PIN : NPM_PIN).test(spec)) {
      problems.push(`fetched tool requires an exact version: ${spec}`);
    }
  };
  for (let next = 0; next < tokens.length; next += 1) {
    const token = tokens[next];
    if (token === '--no-install') {
      if (binary !== 'npx' && !npm) unsupported(`${binary} --no-install`);
      localOnly = true;
    } else if (packages.includes(token)) {
      packageFlag = true;
      checkPin(tokens[++next] ?? '');
    } else if (
      token.startsWith('--') &&
      token.includes('=') &&
      packages.includes(token.split('=')[0])
    ) {
      packageFlag = true;
      checkPin(token.slice(token.indexOf('=') + 1));
    } else if (token === '--') {
      const command = tokens[next + 1];
      checkCommand(command);
      if (!packageFlag && !localOnly) checkPin(command ?? '');
      if (typeof command === 'string' && command) found = true;
      break;
    } else if (booleans.includes(token)) {
      if (['-y', '--yes'].includes(token)) fetchEnabled = true;
    } else if (token.startsWith('-')) {
      unsupported(`${binary} option ${token}`);
    } else {
      checkCommand(token);
      if (!found && !packageFlag && !localOnly) checkPin(token);
      found = true;
      // npm also parses runner options after positional args until explicit --.
      if (!npm) break;
    }
  }
  if (localOnly && (fetchEnabled || packageFlag))
    problems.push('contradictory --no-install and fetch-enabling options');
  if (!found) problems.push('fetched tool requires an exact version: missing package');
  if (!commandFound) unsupported(`${binary} command is missing`);
  return problems;
}

function endpointProblem(source) {
  if (typeof source !== 'string') return 'MCP endpoint must be a string';
  let endpoint;
  try {
    endpoint = new URL(source);
  } catch {
    return 'invalid MCP endpoint';
  }
  // Exact-pinning a stdio bridge must not authorize the remote service it opens.
  if (!['http:', 'https:'].includes(endpoint.protocol) || !LOCAL.has(endpoint.hostname))
    return 'hosted database MCP / non-loopback endpoint is forbidden before launch';
}

function invocationProblems(argv, inMcp, root, cwd, depth = 0) {
  if (depth > 8) throw new Error('nested shell invocation cannot be verified');
  if (!argv[0]) unsupported('missing executable');
  const problems = [];
  if (inMcp) {
    for (const arg of argv) {
      // Windows drive paths are file arguments, not URI schemes.
      const endpoint = /^[a-z]:[\\/]/i.test(arg)
        ? undefined
        : arg.match(/(?:^|=)([a-z][a-z0-9+.-]*:.*)$/i)?.[1];
      if (endpoint) {
        const problem = endpointProblem(endpoint);
        if (problem) problems.push(problem);
      }
    }
  }
  const binary = binaryName(argv[0]);
  const explicitPath = /[\\/]/.test(argv[0]) || argv[0].startsWith('.');
  if (explicitPath) containedPath(argv[0], root, cwd);
  if (['npx', 'npm', 'pnpm', 'yarn', 'uvx'].includes(binary)) {
    problems.push(...fetchProblems(argv, root, cwd));
  } else if (['sh', 'bash', 'dash', 'ash', 'zsh', 'ksh', 'fish'].includes(binary)) {
    if (!['-c', '-lc', '-cl'].includes(argv[1]) || argv.length !== 3)
      unsupported(`${binary} shell options`);
    problems.push(...invocationProblems(words(argv[2]), inMcp, root, cwd, depth + 1));
  } else if (binary === 'env') {
    const start = argv[1] === '--' ? 2 : 1;
    if (!argv[start] || argv[start].startsWith('-') || argv[start].includes('='))
      unsupported('env wrapper');
    problems.push(...invocationProblems(argv.slice(start), inMcp, root, cwd, depth + 1));
  } else if (['node', 'python', 'python3'].includes(binary)) {
    const script = argv[1] === '--' ? argv[2] : argv[1];
    if (!script || script.startsWith('-')) unsupported(`${binary} requires a local script`);
    containedPath(script, root, cwd);
  } else if (!explicitPath) {
    unsupported(binary);
  }
  return problems;
}

function configProblems(value, root, location = '', inMcp = false, seen = new Map()) {
  if (!value || typeof value !== 'object') return [];
  // YAML aliases can enter MCP scope after a non-MCP visit, including cycles.
  const context = inMcp ? 2 : 1;
  const visited = seen.get(value) ?? 0;
  if (visited & context) return [];
  seen.set(value, visited | context);
  const problems = [];
  const report = (message) => problems.push(`${location || '<root>'}: ${message}`);
  if ('command' in value || 'args' in value) {
    if (typeof value.command !== 'string' || !value.command.trim()) {
      report('tool command must be a non-empty string');
    } else if (
      value.args !== undefined &&
      (!Array.isArray(value.args) || value.args.some((arg) => typeof arg !== 'string'))
    ) {
      report('tool args must be an array of strings');
    } else {
      const args = value.args ?? [];
      // Structured argv preserves the executable verbatim, including spaces and
      // Windows separators. Only legacy command strings/shell payloads tokenize.
      const direct = value.args !== undefined || /^(?:[a-z]:[\\/]|\\\\)/i.test(value.command);
      const argv = [...(direct ? [value.command] : words(value.command)), ...args];
      const cwd = value.cwd === undefined ? root : containedPath(value.cwd, root);
      for (const message of invocationProblems(argv, inMcp, root, cwd)) report(message);
    }
  }
  for (const [key, child] of Object.entries(value)) {
    const map = /^(?:mcpServers|mcp_servers|mcp|servers)$/.test(key);
    const mcp = inMcp || map;
    if (map) {
      if (!child || typeof child !== 'object' || Array.isArray(child))
        report('MCP servers map must be an object');
      else
        for (const server of Object.values(child)) {
          if (!server || typeof server !== 'object' || Array.isArray(server))
            report('MCP server must be an object with a command or endpoint');
          else if (
            !('command' in server) &&
            !Object.keys(server).some((name) => /^(?:url|httpUrl|serverUrl|endpoint)$/i.test(name))
          )
            report('MCP server requires a command or endpoint');
        }
    }
    if (/^(?:url|httpUrl|serverUrl|endpoint)$/i.test(key) && mcp) {
      const problem = endpointProblem(child);
      if (problem) report(problem);
    }
    problems.push(
      ...configProblems(child, root, `${location}${location ? '.' : ''}${key}`, mcp, seen)
    );
  }
  return problems;
}

export function checkAgentToolConfig(root = ROOT) {
  const tracked = execFileSync('git', ['ls-files', '-z'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
    .split('\0')
    .filter(Boolean);
  // .claude/settings*.json are deliberately outside the CTO-authorized corpus.
  const files = tracked.filter((path) => AGENT_PATH.test(path) && FORMATS.has(extname(path)));
  if (files.length === 0) throw new Error('tracked agent configuration corpus is empty');
  const findings = [];
  for (const path of files) {
    try {
      if (!lstatSync(join(root, path)).isFile())
        throw new Error('agent configuration must be a regular file');
      const source = readFileSync(join(root, path), 'utf8');
      const config = parse(path, source);
      if (!config || typeof config !== 'object' || Array.isArray(config))
        throw new Error('agent configuration must be an object');
      for (const problem of configProblems(config, resolve(root)))
        findings.push(`${path}: INV-SEC-127: ${problem}`);
    } catch (error) {
      findings.push(`${path}: INV-SEC-127: ${error.message}`);
    }
  }
  return { files, findings };
}
