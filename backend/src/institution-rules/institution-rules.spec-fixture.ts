import { Prisma } from '@prisma/client';
import * as duty from './institution-rule-duty.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { InstitutionRulesCertificationService } from './institution-rules-certification.service';
import { InstitutionRulesCurriculumService } from './institution-rules-curriculum.service';
import { InstitutionRulesRegulatorService } from './institution-rules-regulator.service';
import type { InstitutionRulesContext } from './institution-rules-scope.helper';
import { InstitutionRulesVocabularyService } from './institution-rules-vocabulary.service';

/**
 * In-memory Prisma double for the feature 62 institution-rules specs. It
 * enforces the migration's unique keys (version and intent) with P2002, rolls
 * a failed transaction back, and records every where clause so a spec can
 * assert the tenant AND leaf predicates.
 */

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
export const USER = '44444444-4444-4444-8444-444444444444';
export const TVET_PROGRAMME = '55555555-5555-4555-8555-555555555555';
export const UNIVERSITY_PROGRAMME = '66666666-6666-4666-8666-666666666666';
export const ACCREDITOR_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const ACCREDITOR_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const REGULATOR = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

export const ctx: InstitutionRulesContext = {
  tenantId: TENANT,
  userId: USER,
  organizationId: SCHOOL,
};

export const otherLeafCtx: InstitutionRulesContext = {
  ...ctx,
  organizationId: OTHER_SCHOOL,
};

let seq = 0;
export const intent = (): string =>
  `10000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

type Row = Record<string, unknown>;

const UNIQUE_KEYS: Record<string, string[][]> = {
  accreditor_vocabulary_versions: [
    ['tenant_id', 'organization_id', 'accreditor_id', 'version_no'],
    ['tenant_id', 'organization_id', 'intent_id'],
  ],
  regulator_authority_versions: [
    ['tenant_id', 'organization_id', 'regulator_id', 'version_no'],
    ['tenant_id', 'organization_id', 'intent_id'],
  ],
  certification_rule_versions: [
    ['tenant_id', 'organization_id', 'programme_id', 'version_no'],
    ['tenant_id', 'organization_id', 'intent_id'],
  ],
  curriculum_rule_versions: [
    ['tenant_id', 'organization_id', 'programme_id', 'version_no'],
    ['tenant_id', 'organization_id', 'intent_id'],
  ],
};

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    const value = row[key];
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as {
        lt?: number | string;
        gt?: number | string;
        in?: unknown[];
      };
      if (c.lt !== undefined && !((value as number | string) < c.lt))
        return false;
      if (c.gt !== undefined && !((value as number | string) > c.gt))
        return false;
      if (c.in !== undefined && !c.in.includes(value)) return false;
      return true;
    }
    return value === cond;
  });
}

export interface RecordedWhere {
  model: string;
  op: string;
  where: Row;
}

export function buildRules() {
  // These domain tables have no grant store. The AppModule chain exercises
  // the real locked duty with access_grants and withdrawal (FR-025 AC16).
  jest.spyOn(duty, 'requireLiveRuleDuty').mockResolvedValue(undefined);
  const tables: Record<string, Row[]> = {
    accreditor_vocabulary_versions: [],
    regulator_authority_versions: [],
    certification_rule_versions: [],
    curriculum_rule_versions: [],
    audit_logs: [],
  };
  const calls: RecordedWhere[] = [];
  let id = 0;

  const delegate = (model: string) => ({
    findFirst: (args: { where?: Row; orderBy?: { version_no?: 'desc' } }) => {
      calls.push({ model, op: 'findFirst', where: args.where ?? {} });
      const rows = tables[model].filter((r) => matches(r, args.where));
      if (args.orderBy?.version_no === 'desc') {
        rows.sort(
          (a, b) => (b.version_no as number) - (a.version_no as number),
        );
      }
      return Promise.resolve(rows[0] ?? null);
    },
    findMany: (args: { where?: Row; orderBy?: Row; take?: number }) => {
      calls.push({ model, op: 'findMany', where: args.where ?? {} });
      const rows = tables[model].filter((r) => matches(r, args.where));
      if (args.orderBy?.version_no === 'desc') {
        rows.sort(
          (a, b) => (b.version_no as number) - (a.version_no as number),
        );
      } else if (args.orderBy?.id === 'asc') {
        rows.sort((a, b) => String(a.id).localeCompare(String(b.id)));
      }
      return Promise.resolve(rows.slice(0, args.take ?? rows.length));
    },
    create: (args: { data: Row }) => {
      for (const key of UNIQUE_KEYS[model] ?? []) {
        if (
          tables[model].some((r) => key.every((k) => r[k] === args.data[k]))
        ) {
          return Promise.reject(
            new Prisma.PrismaClientKnownRequestError('Unique constraint', {
              code: 'P2002',
              clientVersion: 'spec',
            }),
          );
        }
      }
      const row = {
        id: `f0000000-0000-4000-8000-${String(++id).padStart(12, '0')}`,
        created_at: new Date('2026-11-12T00:00:00.000Z'),
        ...args.data,
      };
      tables[model].push(row);
      return Promise.resolve(row);
    },
  });

  const leafProgrammes = new Set([`${TENANT}|${SCHOOL}|${TVET_PROGRAMME}`]);
  const universityProgrammes = new Set([
    `${TENANT}|${SCHOOL}|${UNIVERSITY_PROGRAMME}`,
  ]);

  const client: Row = {
    accreditor_vocabulary_versions: delegate('accreditor_vocabulary_versions'),
    regulator_authority_versions: delegate('regulator_authority_versions'),
    certification_rule_versions: delegate('certification_rule_versions'),
    curriculum_rule_versions: delegate('curriculum_rule_versions'),
    audit_logs: delegate('audit_logs'),
    programs: {
      findFirst: ({
        where,
      }: {
        where: { tenant_id: string; organization_id: string; id: string };
      }) => {
        calls.push({ model: 'programs', op: 'findFirst', where });
        const key = `${where.tenant_id}|${where.organization_id}|${where.id}`;
        return Promise.resolve(
          leafProgrammes.has(key) ? { id: where.id } : null,
        );
      },
    },
    academic_programs: {
      findFirst: ({
        where,
      }: {
        where: {
          tenant_id: string;
          id: string;
          academic_departments: { faculties: { organization_id: string } };
        };
      }) => {
        calls.push({ model: 'academic_programs', op: 'findFirst', where });
        const dept = where.academic_departments;
        const key = `${where.tenant_id}|${dept.faculties.organization_id}|${where.id}`;
        return Promise.resolve(
          universityProgrammes.has(key) ? { id: where.id } : null,
        );
      },
    },
  };
  // STRUCT-PROG-003: no programme of this fixture has a published version.
  client.academic_programme_versions = {
    findFirst: () => Promise.resolve(null),
  };
  client.$transaction = async (fn: (tx: unknown) => Promise<unknown>) => {
    const snapshot = Object.fromEntries(
      Object.entries(tables).map(([k, v]) => [k, [...v]]),
    );
    try {
      return await fn(client);
    } catch (error) {
      for (const [k, v] of Object.entries(snapshot)) tables[k] = v;
      throw error;
    }
  };

  const prisma = client as unknown as PrismaService;
  return {
    prisma,
    tables,
    calls,
    vocabulary: new InstitutionRulesVocabularyService(prisma),
    regulator: new InstitutionRulesRegulatorService(prisma),
    certification: new InstitutionRulesCertificationService(prisma),
    curriculum: new InstitutionRulesCurriculumService(prisma),
  };
}

/** Expect a DomainException-shaped refusal with this code and HTTP status. */
export async function expectCode(
  promise: Promise<unknown>,
  code: string,
  status: number,
): Promise<void> {
  // toMatchObject matches nested objects as subsets, so `response` may carry more.
  await expect(promise).rejects.toMatchObject({
    response: { code },
    status,
  });
}
