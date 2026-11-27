// INV-VERIFY-024-CLASS: Walks every non-spec academic source and asserts each grading_systems reader carries tenant_id and a concrete organization_id.
// FR-004 (INV-TENANCY-001, ADR-006): grading_systems carries the school leaf
// organization_id (migration 20261110081422_assessment_policy_definition_versions)
// with a same-tenant composite FK to organizations. Legacy rows are tenant-level
// and deliberately not backfilled, so a NULL organization_id is never a wildcard:
// - the Prisma schema declares the nullable leaf and its (organization_id, tenant_id)
//   relation, so a new-scope read can predicate both;
// - the legacy tenant-level reads stay tenant-level (behind the release gate) and never
//   match a school through organization_id;
// - any new-scope read in backend/src/academic that touches grading_systems predicates
//   tenant_id AND a concrete organization_id.
import { Prisma } from '@prisma/client';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { GradesGradingScaleService } from '../grades/grades-grading-scale.service';
import { loadGradeRanges } from '../grades/grades-scale.helper';
import type { PrismaService } from '../prisma/prisma.service';

const TENANT = '11111111-1111-4111-8111-111111111111';

function model(name: string) {
  const found = Prisma.dmmf.datamodel.models.find((m) => m.name === name);
  if (!found) throw new Error(`unknown Prisma model ${name}`);
  return found;
}

/**
 * Prisma 7 trims the runtime DMMF to name/kind/type, so optionality, list and
 * relation keys are read from the committed schema text (the generator input).
 */
const SCHEMA_TEXT = readFileSync(
  resolve(__dirname, '../../prisma/schema.prisma'),
  'utf8',
);

function schemaModelLines(name: string): string[] {
  const match = SCHEMA_TEXT.match(
    new RegExp(`^model ${name} \\{([\\s\\S]*?)^\\}`, 'm'),
  );
  if (!match) throw new Error(`unknown schema model ${name}`);
  return match[1]
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function bracketed(text: string, key: string): string[] | undefined {
  const found = text.match(new RegExp(`${key}:\\s*\\[([^\\]]*)\\]`));
  return found ? found[1].split(',').map((part) => part.trim()) : undefined;
}

function schemaField(
  modelName: string,
  predicate: (name: string, type: string) => boolean,
) {
  for (const line of schemaModelLines(modelName)) {
    const [name, rawType] = line.split(/\s+/);
    if (!rawType || name.startsWith('@@')) continue;
    const type = rawType.replace(/[?[\]]/g, '');
    if (!predicate(name, type)) continue;
    return {
      name,
      type,
      isRequired: !rawType.endsWith('?') && !rawType.endsWith('[]'),
      isList: rawType.endsWith('[]'),
      relationFromFields: bracketed(line, 'fields'),
      relationToFields: bracketed(line, 'references'),
      line,
    };
  }
  return undefined;
}

function nonSpecSources(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return nonSpecSources(full);
    return entry.endsWith('.ts') && !entry.endsWith('.spec.ts') ? [full] : [];
  });
}

describe('FR-004: grading_systems school leaf', () => {
  it('FR-004: the Prisma schema declares a nullable organization_id leaf on grading_systems', () => {
    const generated = model('grading_systems').fields.find(
      (f) => f.name === 'organization_id',
    );
    expect(generated?.kind).toBe('scalar');
    expect(generated?.type).toBe('String');
    const field = schemaField(
      'grading_systems',
      (name) => name === 'organization_id',
    );
    expect(field).toBeDefined();
    expect(field?.type).toBe('String');
    expect(field?.isRequired).toBe(false);
    expect(field?.line).toContain('@db.Uuid');
  });

  it('FR-004: the leaf relates to organizations through the same-tenant composite key', () => {
    expect(
      model('grading_systems').fields.some(
        (f) => f.kind === 'object' && f.type === 'organizations',
      ),
    ).toBe(true);
    const relation = schemaField(
      'grading_systems',
      (_name, type) => type === 'organizations',
    );
    expect(relation).toBeDefined();
    expect(relation?.isRequired).toBe(false);
    expect(relation?.relationFromFields).toEqual([
      'organization_id',
      'tenant_id',
    ]);
    expect(relation?.relationToFields).toEqual(['id', 'tenant_id']);
    const back = schemaField(
      'organizations',
      (_name, type) => type === 'grading_systems',
    );
    expect(back?.isList).toBe(true);
  });

  it('FR-004: the legacy grade-range read stays tenant-level and never matches a school through organization_id', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = { grading_systems: { findFirst } } as unknown as Pick<
      PrismaService,
      'grading_systems'
    >;
    await expect(loadGradeRanges(prisma, TENANT)).resolves.toBeNull();
    expect(findFirst).toHaveBeenCalledTimes(2);
    for (const [args] of findFirst.mock.calls) {
      expect(args.where.tenant_id).toBe(TENANT);
      expect(args.where).not.toHaveProperty('organization_id');
    }
  });

  it('FR-004: the legacy letter-scale read stays tenant-level and never matches a school through organization_id', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const service = new GradesGradingScaleService({
      grading_systems: { findFirst },
    } as unknown as PrismaService);
    await expect(service.getScale(TENANT)).resolves.toEqual([]);
    const [args] = findFirst.mock.calls[0];
    expect(args.where).toEqual({ tenant_id: TENANT, system_type: 'letter' });
  });

  it('FR-004: no new-scope academic read touches grading_systems without tenant_id and a concrete organization_id', () => {
    const offenders = nonSpecSources(resolve(__dirname))
      .map((file) => ({ file, text: readFileSync(file, 'utf8') }))
      .filter(({ text }) => /grading_systems/.test(text))
      .filter(
        ({ text }) =>
          !/tenant_id/.test(text) ||
          !/organization_id/.test(text) ||
          /organization_id\s*:\s*null/.test(text),
      )
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });
});
