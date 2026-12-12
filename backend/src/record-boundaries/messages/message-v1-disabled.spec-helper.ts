/**
 * Shared fixtures for the FR-027 / FR-029 "disabled in V1" proofs
 * (OWNER-COMMS-001). Only the database client is faked: the guards under test
 * (block read, attachment acceptance, snapshot sanitizer, admission) are the
 * production code.
 */
import { PrismaService } from '../../prisma/prisma.service';
jest.mock('../../prisma/prisma.service');
export const V1_ACTOR = '11111111-1111-4111-8111-111111111111';
export const V1_TENANT = '22222222-2222-4222-8222-222222222222';
export const V1_SCHOOL = '33333333-3333-4333-8333-333333333333';
export const V1_RECIPIENT = '44444444-4444-4444-8444-444444444444';
export const V1_INTENT = '55555555-5555-4555-8555-555555555555';

export interface V1DbOptions {
  /** Active block rows the comm_user_blocks read returns. */
  blocks?: { blocker_id: string; blockee_id: string }[];
  /** Ids the file_records acceptance read returns. */
  acceptedFileIds?: string[];
}

/** A Prisma stand-in: reads answer from the options, every write is recorded. */
export function v1Db(options: V1DbOptions = {}) {
  const snapshotCreate = jest.fn((args: { data: { body: string } }) =>
    Promise.resolve({ id: 'snapshot-1', body: args.data.body }),
  );
  const blockFind = jest.fn(() => Promise.resolve(options.blocks ?? []));
  const tx = {
    comm_user_blocks: { findMany: blockFind },
    message_audience_snapshots: { create: snapshotCreate },
    message_recipient_operations: {
      createMany: jest.fn(() => Promise.resolve({ count: 1 })),
    },
    file_records: {
      updateMany: jest.fn(() =>
        Promise.resolve({ count: (options.acceptedFileIds ?? []).length }),
      ),
    },
    audit_logs: { create: jest.fn(() => Promise.resolve({})) },
  };
  const prisma = Object.assign(new PrismaService(), {
    ...tx,
    file_records: {
      ...tx.file_records,
      findMany: jest.fn(() =>
        Promise.resolve((options.acceptedFileIds ?? []).map((id) => ({ id }))),
      ),
    },
    $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
  });
  return { prisma, tx, snapshotCreate, blockFind };
}
