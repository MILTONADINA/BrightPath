/** Isolated PostgreSQL fixture: run only against the disposable local instance below. */
import assert from 'node:assert/strict';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  assignLearnerToTrip,
  endTripAssignment,
} from '../src/transport/transport-assignment.helper';

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const tenant = id(1),
  organization = id(2),
  trip = id(3),
  student = id(4),
  actor = id(5);
// Deliberately fixed local address; never consume a caller-supplied database URL.
process.env.DATABASE_URL =
  'postgresql://transport_fixture@127.0.0.1:55438/transport_fixture';
const prisma = new PrismaService();
const fixtures = {
  user_roles: {
    findMany: () =>
      Promise.resolve([
        { role: 'transport_officer', organization_id: organization },
      ]),
  },
  students: { findFirst: () => Promise.resolve({ id: student }) },
  transport_trips: {
    findFirst: () =>
      Promise.resolve({
        id: trip,
        vehicle_id: id(6),
        route_version_id: id(7),
      }),
  },
  transport_vehicles: {
    findFirst: () =>
      Promise.resolve({
        id: id(6),
        organization_id: organization,
        capacity: 30,
        insurance_policy: null,
        insurance_expiry: null,
        last_service_date: null,
        next_service_due: null,
      }),
  },
  tenant_settings: {
    findFirst: () =>
      Promise.resolve({
        settings: { required_evidence_kinds: ['capacity'] },
      }),
  },
  transport_vehicle_evidence: {
    findMany: () =>
      Promise.resolve([
        {
          kind: 'capacity',
          expires_at: new Date(Date.now() + 86400000),
          reference: 'fixture',
        },
      ]),
  },
  transport_custody_events: { findMany: () => Promise.resolve([]) },
  audit_logs: { create: () => Promise.resolve({}) },
};
const transaction = prisma.$transaction.bind(prisma);
Object.assign(prisma, fixtures, {
  $transaction: <T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
    options?: { isolationLevel?: Prisma.TransactionIsolationLevel },
  ) => transaction((tx) => work(Object.assign(tx, fixtures)), options),
});
const assign = (intent: number) =>
  assignLearnerToTrip(
    prisma,
    {
      tenantId: tenant,
      tripId: trip,
      studentId: student,
      consentRef: 'fixture-consent',
      intentId: id(intent),
    },
    actor,
  );

async function main() {
  await prisma.$executeRawUnsafe(`CREATE TABLE public.transport_trip_assignments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, organization_id uuid NOT NULL,
    trip_id uuid NOT NULL, student_id uuid NOT NULL, consent_ref varchar(100) NOT NULL,
    status varchar(16) NOT NULL DEFAULT 'assigned', intent_id uuid NOT NULL, created_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz,
    UNIQUE (tenant_id, trip_id, student_id), UNIQUE (tenant_id, intent_id)
  )`);
  await prisma.$executeRawUnsafe(`CREATE TABLE public.transport_trip_assignment_intents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, organization_id uuid NOT NULL,
    assignment_id uuid NOT NULL, intent_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, intent_id)
  )`);
  // Competing first assignments exercise the unique-seat recovery path too.
  const first = await Promise.all([10, 11, 12, 13].map(assign));
  assert.equal(new Set(first.map((r) => r.assignment.id)).size, 1);
  const duplicates = await Promise.all([20, 20, 20, 21, 22, 23].map(assign));
  assert(duplicates.every((r) => r.replayed));
  assert.equal(
    await prisma.transport_trip_assignment_intents.count({
      where: { tenant_id: tenant },
    }),
    8,
  );
  const ended = await endTripAssignment(
    prisma,
    tenant,
    actor,
    first[0].assignment.id,
  );
  assert(ended.ended);
  for (const intent of [10, 11, 12, 13, 20, 21, 22, 23]) {
    const replay = await assign(intent);
    assert(replay.replayed);
    assert.equal(replay.assignment.status, 'ended');
  }
  assert.equal(
    await prisma.transport_trip_assignment_intents.count({
      where: { tenant_id: tenant, intent_id: id(20) },
    }),
    1,
  );
  console.log(
    'PASS: PostgreSQL concurrent first/duplicate intents retain exactly eight receipts; all retries preserve the ended seat',
  );
}
main()
  .finally(() => prisma.$disconnect())
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
