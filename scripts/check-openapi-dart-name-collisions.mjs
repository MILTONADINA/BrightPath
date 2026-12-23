#!/usr/bin/env node
// INV-CONTRACT-002, gate [27]: reject uncompilable Dart members before generation.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// OpenAPI Generator 7.20.0 AbstractDartCodegen.toVarName / StringUtils.camelize.
// Preserve all-uppercase identifiers; Dart does not acronym-fold camelCase.
const symbols = new Map(Object.entries({
  $: 'Dollar', '€': 'Euro', '^': 'Caret', '|': 'Pipe', '=': 'Equal',
  '*': 'Star', '&': 'Ampersand', '%': 'Percent', '#': 'Hash', '@': 'At',
  '!': 'Exclamation', '+': 'Plus', ':': 'Colon', ';': 'Semicolon',
  '>': 'Greater_Than', '<': 'Less_Than', '.': 'Period', '?': 'Question_Mark',
  ',': 'Comma', "'": 'Quote', '"': 'Double_Quote', '/': 'Slash',
  '\\': 'Back_Slash', '(': 'Left_Parenthesis', ')': 'Right_Parenthesis',
  '{': 'Left_Curly_Bracket', '}': 'Right_Curly_Bracket',
  '[': 'Left_Square_Bracket', ']': 'Right_Square_Bracket', '~': 'Tilde',
  '`': 'Backtick',
}));
const reserved = new Set((
  'abstract as assert async augment await base break case catch class const continue ' +
  'covariant default deferred do dynamic else enum export extends extension external ' +
  'factory false final finally for function get hide if implements import in inout ' +
  'interface is late library mixin native new null of on operator out part patch ' +
  'required rethrow return sealed set show source static super switch sync this throw ' +
  'true try typedef var void when while with yield bool int num double'
).split(' '));

export function dartMemberName(property) {
  let name = property.replaceAll('-', '_');
  if (name === '_') return 'underscore';
  name = name.replace(/^_/, '');
  if (/^[A-Z_]*$/.test(name)) return name;
  name = [...name].map((char) => symbols.has(char) ? `${symbols.get(char)}_` : char).join('');
  name = name.replaceAll(' ', '_').replace(/[^a-zA-Z0-9_]/g, '');
  name = name.replace(/^./, (char) => char.toUpperCase());
  // Repeated replacement matters for consecutive underscores.
  while (/_./.test(name)) {
    name = name.replace(/_(.)/, (_, char) => char.toUpperCase());
  }
  name = name.replace(/^[^a-zA-Z]*[a-zA-Z]?/, (prefix) => prefix.toLowerCase()).replaceAll('_', '');
  if (/^\d/.test(name)) name = `n${name}`;
  return reserved.has(name.toLowerCase()) ? `${name}_` : name;
}

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const pointerPart = (value) => value.replaceAll('~', '~0').replaceAll('/', '~1');

export function findDartNameCollisions(document) {
  if (!isRecord(document?.components?.schemas) || Object.keys(document.components.schemas).length === 0) {
    throw new Error('OpenAPI components.schemas must be a non-empty object');
  }
  const collisions = [];
  let checked = 0;
  function properties(schema, seen = new Set()) {
    if (!isRecord(schema) || seen.has(schema)) return new Set();
    const nextSeen = new Set([...seen, schema]);
    const names = new Set(Object.keys(schema.properties ?? {}));
    if (schema.$ref) {
      if (!schema.$ref.startsWith('#/')) throw new Error(`Unsupported external schema reference: ${schema.$ref}`);
      let target = document;
      for (const part of schema.$ref.slice(2).split('/')) {
        target = target?.[part.replaceAll('~1', '/').replaceAll('~0', '~')];
      }
      if (!isRecord(target)) throw new Error(`Unresolved schema reference: ${schema.$ref}`);
      for (const name of properties(target, nextSeen)) names.add(name);
    }
    for (const parent of schema.allOf ?? []) {
      for (const name of properties(parent, nextSeen)) names.add(name);
    }
    return names;
  }
  function walk(value, location) {
    if (Array.isArray(value)) {
      value.forEach((child, index) => walk(child, `${location}/${index}`));
      return;
    }
    if (!isRecord(value)) return;
    if (value.properties || value.allOf) {
      checked++;
      const members = new Map();
      for (const property of [...properties(value)].sort()) {
        const member = dartMemberName(property);
        const names = members.get(member) ?? [];
        names.push(property);
        members.set(member, names);
      }
      for (const [member, names] of members) {
        if (names.length > 1) collisions.push({ schema: location, member, properties: names });
      }
    }
    for (const [key, child] of Object.entries(value)) {
      // Payload examples/defaults are data, not generated schema definitions.
      if (!location.endsWith('/properties') && ['example', 'examples', 'default', 'enum', 'const'].includes(key)) continue;
      walk(child, `${location}/${pointerPart(key)}`);
    }
  }
  walk(document, '#');
  if (checked === 0) throw new Error('OpenAPI contains no object schemas to check');
  return { checked, collisions };
}

export function main(args = process.argv.slice(2)) {
  if (args.length > 1) throw new Error('usage: node scripts/check-openapi-dart-name-collisions.mjs [OPENAPI_PATH]');
  const input = args[0] ?? fileURLToPath(new URL('../backend/openapi.json', import.meta.url));
  const { checked, collisions } = findDartNameCollisions(JSON.parse(readFileSync(input, 'utf8')));
  for (const { schema, member, properties } of collisions) {
    console.error(`FAIL: ${schema}: ${properties.join(', ')} collapse to Dart member ${member}`);
  }
  if (collisions.length) return 1;
  console.log(`PASS: OpenAPI Dart member names are collision-free (${checked} object schemas checked)`);
  return 0;
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`FAIL: ${error.message}`);
    process.exitCode = 1;
  }
}
