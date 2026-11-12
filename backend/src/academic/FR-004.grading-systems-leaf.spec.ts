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

function nonSpecSources(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return nonSpecSources(full);
    return entry.endsWith('.ts') && !entry.endsWith('.spec.ts') ? [full] : [];
  });
}

describe('FR-004: grading_systems school leaf', () => {
  it('FR-004: the Prisma schema declares a nullable organization_id leaf on grading_systems', () => {
    const field = model('grading_systems').fields.find(
      (f) => f.name === 'organization_id',
    );
    expect(field).toBeDefined();
    expect(field?.kind).toBe('scalar');
    expect(field?.type).toBe('String');
    expect(field?.isRequired).toBe(false);
  });

  it('FR-004: the leaf relates to organizations through the same-tenant composite key', () => {
    const relation = model('grading_systems').fields.find(
      (f) => f.kind === 'object' && f.type === 'organizations',
    );
    expect(relation).toBeDefined();
    expect(relation?.isRequired).toBe(false);
    expect(relation?.relationFromFields).toEqual(['organization_id', 'tenant_id']);
    expect(relation?.relationToFields).toEqual(['id', 'tenant_id']);
    const back = model('organizations').fields.find(
      (f) => f.kind === 'object' && f.type === 'grading_systems',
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
