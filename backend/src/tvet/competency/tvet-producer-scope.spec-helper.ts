import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import type { Prisma } from '@prisma/client';
import { makeTvetPrisma } from './tvet-competency-prisma-mock.spec-helper';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';
import type {
  ProducerContext,
  ProducerStore,
  ProducerTx,
} from './tvet-producer-governance.helper';

export const uuid = (n: number) =>
  `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const HOME: ProducerContext = {
  tenantId: uuid(1),
  organizationId: uuid(2),
  actorId: uuid(3),
};
export const AUTHOR = uuid(4);
export const FOREIGN = [
  { label: 'another tenant', tenantId: uuid(91), organizationId: uuid(2) },
  { label: 'another school', tenantId: uuid(1), organizationId: uuid(92) },
];
export const approveAll = { isNamedApprover: () => Promise.resolve(true) };

const scoped = (name: string, columns: string) =>
  `CREATE TABLE public.${name} (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid, organization_id uuid${columns});`;
// Only the columns the producer SQL names. No foreign keys, so that a row of one
// scope can point at another scope's id and the query predicates alone decide.
const DDL = [
  scoped(
    'tvet_producer_submissions',
    ', family text, author_id uuid, payload jsonb, request_digest text, action text, attachment_id uuid, base_version int, certification_rule_version_id uuid, effective_from timestamptz, effective_until timestamptz, expected_rule_version_id uuid, external boolean, outcome_id uuid, partner_id uuid, programme_id uuid, qualification_id uuid, rule_key text, rule_version_id uuid, staff_id uuid, unit_key text, withdrawn boolean',
  ),
  scoped(
    'tvet_producer_reviews',
    ', submission_id uuid, reviewer_id uuid, decision text, reason text, evidence_ref text, request_digest text, created_at timestamptz DEFAULT now()',
  ),
  scoped(
    'certification_rule_versions',
    ', programme_id uuid, regulator_authority_version_id uuid, accreditor_vocabulary_version_id uuid, created_by uuid',
  ),
  scoped('programs', ''),
  scoped('regulator_authority_versions', ''),
  scoped('accreditor_vocabulary_versions', ''),
  scoped(
    'competency_rule_versions',
    ', rule_key text, version_no int, accreditor_ref text, program_id uuid, definition jsonb, approved_by uuid, approved_at timestamptz, certification_rule_version_id uuid, author_id uuid, effective_from timestamptz, effective_until timestamptz, publication_digest text, supersedes uuid',
  ),
  scoped(
    'competency_component_outcomes',
    ', student_id uuid, rule_version_id uuid, assessor_staff_id uuid',
  ),
  scoped('staff', ', user_id uuid'),
  scoped('students', ', profile_id uuid'),
  scoped(
    'competency_outcome_invalidations',
    ', outcome_id uuid, reason text, invalidated_by uuid, request_digest text',
  ),
  scoped(
    'competency_invalidation_reviews',
    ', invalidation_id uuid, request_digest text, created_at timestamptz DEFAULT now()',
  ),
  'CREATE TABLE public.audit_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid, school_id uuid, user_id uuid, action text, resource_type text, resource_id uuid, changes jsonb, status text);',
].join('\n');

export const IDS = {
  submission: uuid(5),
  programme: uuid(6),
  certification: uuid(7),
  regulator: uuid(8),
  vocabulary: uuid(9),
  outcome: uuid(10),
  staff: uuid(11),
  student: uuid(12),
  rule: uuid(13),
  invalidation: uuid(14),
};

interface Reply {
  id: number;
  rows?: unknown[];
  error?: string;
}

export function startScopeDatabase() {
  const child = spawn(
    process.execPath,
    [join(__dirname, 'tvet-producer-scope.pglite-runner.mjs')],
    { stdio: ['pipe', 'pipe', 'inherit'] },
  );
  const waiting = new Map<number, (reply: Reply) => void>();
  createInterface({ input: child.stdout }).on('line', (line) => {
    const reply = JSON.parse(line) as Reply;
    waiting.get(reply.id)?.(reply);
    waiting.delete(reply.id);
  });
  let sequence = 0;
  const send = (text: string, values?: unknown[]) =>
    new Promise<unknown[]>((resolve, reject) => {
      const id = ++sequence;
      waiting.set(id, (reply) =>
        reply.error
          ? reject(new Error(reply.error))
          : resolve(reply.rows ?? []),
      );
      child.stdin.write(`${JSON.stringify({ id, text, values })}\n`);
    });
  const run = (sql: Prisma.Sql) => send(sql.text, sql.values);

  const auditModel = makeTvetPrisma().audit_logs;
  const audit: jest.Mock = jest.fn();
  audit.mockImplementation(async ({ data }: Prisma.audit_logsCreateArgs) => {
    await send(
      `INSERT INTO public.audit_logs(tenant_id,school_id,user_id,action,resource_type,resource_id,changes,status)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        data.tenant_id,
        data.school_id,
        data.user_id,
        data.action,
        data.resource_type,
        data.resource_id,
        JSON.stringify(data.changes),
        data.status,
      ],
    );
    return {};
  });
  auditModel.create = audit;
  const tx: ProducerTx = {
    $queryRaw: jest.fn().mockImplementation(run),
    $executeRaw: jest
      .fn()
      .mockImplementation((sql: Prisma.Sql) => run(sql).then(() => 1)),
    audit_logs: auditModel,
  };
  const store: ProducerStore = {
    $transaction: async (work) => {
      await send('BEGIN');
      try {
        const result = await work(tx);
        await send('COMMIT');
        return result;
      } catch (error) {
        await send('ROLLBACK');
        throw error;
      }
    },
  };

  const insert = (
    table: string,
    row: Record<string, unknown>,
  ): Promise<unknown[]> => {
    const columns = Object.keys(row);
    return send(
      `INSERT INTO public.${table} (${columns.join(',')}) VALUES (${columns
        .map((_, i) => `$${i + 1}`)
        .join(',')})`,
      Object.values(row),
    );
  };
  const at = (scope: { tenantId: string; organizationId: string }) => ({
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  });
  /** The home school's source records; nothing for any other scope. */
  async function reset() {
    await send('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await send(DDL);
    const home = at(HOME);
    await insert('programs', { id: IDS.programme, ...home });
    await insert('regulator_authority_versions', {
      id: IDS.regulator,
      ...home,
    });
    await insert('accreditor_vocabulary_versions', {
      id: IDS.vocabulary,
      ...home,
    });
    await insert('certification_rule_versions', {
      id: IDS.certification,
      ...home,
      programme_id: IDS.programme,
      regulator_authority_version_id: IDS.regulator,
      accreditor_vocabulary_version_id: IDS.vocabulary,
      created_by: AUTHOR,
    });
    await insert('staff', { id: IDS.staff, ...home, user_id: AUTHOR });
    await insert('students', { id: IDS.student, ...home, profile_id: null });
    await insert('competency_component_outcomes', {
      id: IDS.outcome,
      ...home,
      student_id: IDS.student,
      rule_version_id: IDS.rule,
      assessor_staff_id: IDS.staff,
    });
  }
  /** Every row of every table, to prove that a refused request wrote nothing. */
  async function snapshot() {
    const tables = [
      'tvet_producer_submissions',
      'tvet_producer_reviews',
      'competency_rule_versions',
      'competency_outcome_invalidations',
      'competency_invalidation_reviews',
      'audit_logs',
    ];
    const rows: unknown[] = [];
    for (const table of tables)
      rows.push(await send(`SELECT * FROM public.${table} ORDER BY id`, []));
    return rows;
  }
  return {
    store,
    audit,
    send,
    insert,
    at,
    reset,
    snapshot,
    close: () =>
      new Promise<void>((resolve) => {
        child.once('exit', () => resolve());
        child.stdin.end();
      }),
  };
}

export const decision = (intentId: string) => ({
  intentId,
  authorId: AUTHOR,
  reason: 'Reviewed source',
  evidenceRef: 'evidence-1',
  effectiveFrom: new Date('2026-01-01T00:00:00Z'),
  effectiveUntil: null,
});
export const publication = (intentId = IDS.submission) => ({
  ...decision(intentId),
  programmeId: IDS.programme,
  ruleKey: 'rule-1',
  baseVersion: 0,
  certificationRuleVersionId: IDS.certification,
  accreditorRef: 'authority-1',
  mappingEvidenceRef: 'mapping-1',
  definition: JSON.parse(
    JSON.stringify(tvetRuleFixture()),
  ) as Prisma.InputJsonObject,
});
export const invalidation = (intentId = IDS.invalidation) => ({
  ...decision(intentId),
  outcomeId: IDS.outcome,
  expectedRuleVersionId: IDS.rule,
});
