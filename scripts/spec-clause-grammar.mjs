/** Dependency-free canonical grammar for PLATFORM_INVARIANTS_SPEC clauses. */

const CLAUSE_HEADING = /^###\s+(INV-[A-Z]+-\d{3})\s+—\s+(.+?)\s*$/;
export const CLAUSE_FIELDS = Object.freeze([
  'Applies to',
  'Normative',
  'Falsified by',
  'Why',
  'Enforced by',
]);

/** Return every complete value for a bold clause field. */
export function clauseFieldValues(body, field) {
  if (!CLAUSE_FIELDS.includes(field)) throw new Error(`unknown clause field: ${field}`);
  const marker = `**${field}:**`;
  const matches = [];
  let offset = 0;
  for (const line of body.split(/(?<=\n)/u)) {
    if (line.startsWith(marker)) {
      const valueStart = offset + marker.length;
      const remainder = body.slice(valueStart);
      const next = remainder.search(/^\*\*[A-Z][^\n]*?:\*\*/mu);
      matches.push((next < 0 ? remainder : remainder.slice(0, next)).trim());
    }
    offset += line.length;
  }
  return matches;
}

/** A retired clause keeps its id and heading; its body is only a retirement note. */
export function isRetiredClause(body) {
  return /^\s*\*\*RETIRED\*\*/u.test(body);
}

/** The normative clause grammar: complete, ordered, unique, and substantive. */
export function clauseStructureProblems(clause) {
  if (isRetiredClause(clause.body)) return [];
  const problems = [];
  const positions = [];
  for (const field of CLAUSE_FIELDS) {
    const values = clauseFieldValues(clause.body, field);
    if (values.length !== 1) {
      problems.push(`${clause.id} must contain exactly one **${field}:** field (found ${values.length})`);
      continue;
    }
    positions.push(clause.body.indexOf(`**${field}:**`));
    const minimum = field === 'Enforced by' || field === 'Applies to' ? 1 : 20;
    if (values[0].length < minimum) problems.push(`${clause.id} **${field}:** is not substantive`);
    if (field === 'Normative' && !/\bMUST(?:\s+NOT)?\b/u.test(values[0])) {
      problems.push(`${clause.id} **Normative:** does not state MUST or MUST NOT`);
    }
  }
  if (
    positions.length === CLAUSE_FIELDS.length &&
    positions.some((value, index) => index > 0 && value < positions[index - 1])
  ) problems.push(`${clause.id} clause fields are not in canonical order`);
  return problems;
}

/** Clause blocks, in document order. Any next h1/h2/h3 closes a clause. */
export function parseClauses(markdown) {
  const output = [];
  let current = null;
  for (const line of markdown.split('\n')) {
    const heading = line.match(CLAUSE_HEADING);
    if (heading) {
      if (current) output.push(current);
      current = { id: heading[1], title: heading[2], body: [] };
      continue;
    }
    if (current && /^#{1,3}\s/.test(line)) {
      output.push(current);
      current = null;
      continue;
    }
    if (current) current.body.push(line);
  }
  if (current) output.push(current);
  return output.map((clause) => ({ ...clause, body: clause.body.join('\n') }));
}
