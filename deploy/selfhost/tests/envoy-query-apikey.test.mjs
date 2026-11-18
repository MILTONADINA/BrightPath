// SEC-F9 (CWE-1333): the api-gw Envoy Lua filters read ?apikey= from an attacker-controlled
// query string. The vendored filters scanned it with string.gmatch(query, "([^&]+)=([^&]*)"),
// which backtracks over every start offset of a long query with no '&' and no '=': quadratic
// CPU on an Envoy worker thread, unauthenticated. The local patch replaces it with a linear
// segment scan. These checks run the real inline_code blocks from lds.template.yaml in a
// stock Lua interpreter (the same pattern matcher as Envoy's LuaJIT) against a mocked
// request handle:
//   - a 50,000-character pathological query completes inside a small time budget;
//   - the new parser returns exactly what the vendored gmatch loop returned, on a large
//     random corpus of short queries (the gmatch loop is the reference oracle here);
//   - the copy filter still adds the header from ?apikey=, and only when it is absent.
// Needs `lua` or `luajit` on PATH; without one the test fails, rather than passing unrun.
//   node --test deploy/selfhost/tests/envoy-query-apikey.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const TEMPLATE = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'volumes',
  'api',
  'envoy',
  'lds.template.yaml',
);

/** Every `inline_code: |` block of the template, dedented, with ${VARS} left empty. */
function luaBlocks() {
  const lines = readFileSync(TEMPLATE, 'utf8').split('\n');
  const blocks = [];
  for (let i = 0; i < lines.length; i += 1) {
    const header = /^(\s*)inline_code: \|\s*$/.exec(lines[i]);
    if (!header) continue;
    const body = [];
    let indent = null;
    for (i += 1; i < lines.length; i += 1) {
      const line = lines[i];
      if (line.trim() === '') {
        body.push('');
        continue;
      }
      const lead = line.length - line.trimStart().length;
      if (lead <= header[1].length) break;
      indent ??= lead;
      body.push(line.slice(indent));
    }
    i -= 1;
    blocks.push(luaCompat(body.join('\n').replace(/\$\{[A-Z_]+\}/g, '')));
  }
  return blocks;
}

/**
 * Envoy runs LuaJIT (Lua 5.1), where a generic-for variable may be reassigned; the
 * vendored replace_query_apikey does `part = ...` inside its loop. Lua 5.4+ makes loop
 * variables const, so for a stock interpreter the loop variable is copied into a local
 * of the same name first. Nothing else in the code is changed.
 */
function luaCompat(source) {
  return source.replace(
    /for part in (string\.gmatch\([^\n]*\)) do\n/g,
    'for part_loop_value in $1 do\nlocal part = part_loop_value\n',
  );
}

function luaBinary() {
  for (const candidate of ['luajit', 'lua']) {
    if (spawnSync(candidate, ['-v'], { encoding: 'utf8' }).status === 0) return candidate;
  }
  return null;
}

const LUA = luaBinary();

function runLua(source) {
  assert.ok(LUA, 'SEC-F9 needs lua or luajit on PATH to run the Envoy filter code');
  const result = spawnSync(LUA, ['-'], { input: source, encoding: 'utf8', timeout: 60_000 });
  assert.equal(result.signal, null, `lua was killed (${result.signal}): ${result.stderr}`);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

const copyFilter = () => {
  const found = luaBlocks().filter((b) => b.includes('headers:add("apikey"'));
  assert.equal(found.length, 1, 'exactly one apikey-copy filter');
  return found[0];
};
const translateFilter = () => {
  const found = luaBlocks().filter((b) => b.includes('local function extract_query_apikey'));
  assert.equal(found.length, 1, 'exactly one apikey-translate filter');
  return found[0];
};

// A mocked request handle: no apikey header, a route that is not functions-v1.
const MOCK = String.raw`
local function mock_handle(path)
  local added = {}
  local headers = {
    get = function(_, name) if name == ":path" then return path end return nil end,
    add = function(_, name, value) added[name] = value end,
    replace = function(_, name, value) added[name] = value end,
  }
  local handle = {
    headers = function() return headers end,
    streamInfo = function() return { routeName = function() return "storage-v1" end } end,
  }
  return handle, added
end
`;

// The vendored loop, kept here only as the reference the patch must agree with.
const ORACLE = String.raw`
local function oracle_apikey(query)
  for key, value in string.gmatch(query, "([^&]+)=([^&]*)") do
    if key == "apikey" and value ~= "" then
      return value
    end
  end
  return nil
end
local function oracle_replace_key(part)
  local key = string.match(part, "([^=]+)=(.*)")
  return key
end
`;

const PATHOLOGICAL_CHARS = 50_000;
const BUDGET_SECONDS = 0.5;

test('SEC-F9 copy filter: a 50,000-character query with no & or = is scanned in linear time', () => {
  const out = runLua(`${copyFilter()}\n${MOCK}
local path = "/storage/v1/object/public/x?" .. string.rep("a", ${PATHOLOGICAL_CHARS})
local handle, added = mock_handle(path)
local started = os.clock()
envoy_on_request(handle)
io.write(string.format("%.4f %s", os.clock() - started, tostring(added.apikey)))
`);
  const [seconds, added] = out.split(' ');
  assert.equal(added, 'nil');
  assert.ok(Number(seconds) < BUDGET_SECONDS, `copy filter took ${seconds}s (budget ${BUDGET_SECONDS}s)`);
});

test('SEC-F9 translate filter: extract_query_apikey on a 50,000-character query is linear', () => {
  const out = runLua(`${translateFilter()}\n
local query_path = "/auth/v1/token?" .. string.rep("a", ${PATHOLOGICAL_CHARS})
local started = os.clock()
local found = extract_query_apikey(query_path)
local mid = os.clock()
local replaced = replace_query_apikey(query_path .. "&apikey=x", "y")
io.write(string.format("%.4f %.4f %s %s", mid - started, os.clock() - mid, tostring(found), tostring(replaced ~= nil)))
`);
  const [extractSeconds, replaceSeconds, found, replaced] = out.split(' ');
  assert.equal(found, 'nil');
  assert.equal(replaced, 'true');
  assert.ok(Number(extractSeconds) < BUDGET_SECONDS, `extract took ${extractSeconds}s`);
  assert.ok(Number(replaceSeconds) < BUDGET_SECONDS, `replace took ${replaceSeconds}s`);
});

test('SEC-F9 the linear parser returns exactly what the vendored gmatch loop returned', () => {
  // Short random queries over the characters that matter, plus fixed edge cases.
  const out = runLua(`${translateFilter()}\n${ORACLE}
math.randomseed(20261118)
local alphabet = { "a", "p", "i", "k", "e", "y", "=", "&", "x" }
local cases = { "", "=", "&", "apikey", "apikey=", "apikey=a", "=apikey=a", "==a", "apikey==a",
  "apikey=a=b", "x=1&apikey=k", "apikey=&apikey=k", "&&apikey=k&", "a=apikey=k", "apikey=k&apikey=j" }
for _ = 1, 40000 do
  local parts = {}
  local n = math.random(0, 14)
  for j = 1, n do
    if math.random() < 0.35 then parts[j] = "apikey" else parts[j] = alphabet[math.random(#alphabet)] end
  end
  cases[#cases + 1] = table.concat(parts)
end
local mismatches = 0
for _, q in ipairs(cases) do
  if query_apikey(q) ~= oracle_apikey(q) then
    mismatches = mismatches + 1
    if mismatches <= 5 then io.stderr:write("query mismatch: " .. q .. "\\n") end
  end
  -- replace_query_apikey's per-part key, checked through its public behaviour
  local new_path = replace_query_apikey("/p?" .. q, "NEW")
  local expect_parts, expect_replaced = {}, false
  for part in string.gmatch(q, "([^&]+)") do
    local kept = part
    if oracle_replace_key(part) == "apikey" then kept = "apikey=NEW"; expect_replaced = true end
    expect_parts[#expect_parts + 1] = kept
  end
  local expected = expect_replaced and ("/p?" .. table.concat(expect_parts, "&")) or nil
  if new_path ~= expected then
    mismatches = mismatches + 1
    if mismatches <= 5 then io.stderr:write("replace mismatch: " .. q .. "\\n") end
  end
end
io.write(#cases .. " " .. mismatches)
`);
  const [count, mismatches] = out.split(' ').map(Number);
  assert.ok(count > 40000);
  assert.equal(mismatches, 0);
});

test('SEC-F9 copy filter still copies ?apikey= into the header', () => {
  const out = runLua(`${copyFilter()}\n${MOCK}
local handle, added = mock_handle("/storage/v1/object/x?a=1&apikey=k1&apikey=k2")
envoy_on_request(handle)
local h2, added2 = mock_handle("/storage/v1/object/x?apikey=")
envoy_on_request(h2)
io.write(tostring(added.apikey) .. " " .. tostring(added2.apikey))
`);
  assert.equal(out, 'k1 nil');
});
