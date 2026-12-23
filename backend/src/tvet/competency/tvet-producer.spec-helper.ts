import type { Prisma } from '@prisma/client';
import type {
  ProducerContext,
  ProducerStore,
  ProducerTx,
} from './tvet-producer-governance.helper';
import { makeTvetPrisma } from './tvet-competency-prisma-mock.spec-helper';

export const producerContext: ProducerContext = {
  tenantId: '10000000-0000-4000-8000-000000000001',
  organizationId: '10000000-0000-4000-8000-000000000002',
  actorId: '10000000-0000-4000-8000-000000000003',
};
export const producerAuthor = '10000000-0000-4000-8000-000000000004';
export function producerFixture() {
  const query = jest.fn();
  const execute = jest.fn().mockResolvedValue(1);
  const auditModel = makeTvetPrisma().audit_logs;
  const audit = jest.fn().mockResolvedValue({});
  auditModel.create = audit;
  const tx: ProducerTx = {
    $queryRaw: query,
    $executeRaw: execute,
    audit_logs: auditModel,
  };
  const store: ProducerStore = { $transaction: async (work) => work(tx) };
  const approvers = { isNamedApprover: jest.fn().mockResolvedValue(true) };
  return { query, execute, audit, store, approvers, tx };
}
export function producerDecision() {
  return {
    intentId: '10000000-0000-4000-8000-000000000005',
    authorId: producerAuthor,
    reason: 'Reviewed source version',
    evidenceRef: 'evidence-1',
    effectiveFrom: new Date('2026-12-22T00:00:00Z'),
    effectiveUntil: null,
  };
}
export function sqlCalls(mock: jest.Mock): Prisma.Sql[] {
  return mock.mock.calls.map(([sql]) => sql as Prisma.Sql);
}
