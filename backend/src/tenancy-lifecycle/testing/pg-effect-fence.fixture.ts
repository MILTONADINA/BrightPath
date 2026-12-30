import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { ROLE_CAPABILITIES } from '../../auth/role-grants/first-school-role.catalogue';
import type { FinanceAdjustmentsRecordSettlementDto } from '../../finance-adjustments/dto/finance-adjustments-settlement.dto';

/** Synthetic rows only, in the job-owned whole-chain PostgreSQL database. */
export async function seedEffectFenceFixture(
  db: PrismaService,
  generations = true,
) {
  const ids = {
    tenant: randomUUID(),
    school: randomUUID(),
    actor: randomUUID(),
    staff: randomUUID(),
    admin: randomUUID(),
    student: randomUUID(),
    guardian: randomUUID(),
    grant: randomUUID(),
  };
  await db.$transaction(async (tx) => {
    await tx.tenants.create({
      data: {
        id: ids.tenant,
        name: 'Synthetic fence proof',
        type: 'school',
        slug: `fence-${ids.tenant}`,
        country_code: 'KE',
        timezone: 'Africa/Nairobi',
        currency: 'KES',
        status: 'active',
        is_active: true,
      },
    });
    await tx.organizations.create({
      data: {
        id: ids.school,
        tenant_id: ids.tenant,
        name: 'Synthetic fence school',
        type: 'school',
        is_active: true,
      },
    });
    await tx.schools.create({
      data: {
        tenant_id: ids.tenant,
        organization_id: ids.school,
        name: 'Synthetic fence school',
      },
    });
    for (const id of [ids.actor, ids.admin]) {
      await tx.$executeRaw`INSERT INTO auth.users (id) VALUES (${id}::uuid)`;
      await tx.public_users.create({
        data: {
          id,
          tenant_id: ids.tenant,
          email: `${id}@example.test`,
          first_name: 'Synthetic',
          last_name: 'Principal',
        },
      });
      await tx.profiles.create({
        data: {
          id,
          tenant_id: ids.tenant,
          organization_id: ids.school,
          full_name: 'Synthetic principal',
          email: `${id}@example.test`,
        },
      });
    }
    await tx.staff.create({
      data: {
        id: ids.staff,
        tenant_id: ids.tenant,
        organization_id: ids.school,
        user_id: ids.actor,
        staff_number: 'FENCE-STAFF-1',
        employee_type: 'administrative',
        designation: 'Cash custodian',
        gender: 'other',
        phone: '+254****0000',
        hire_date: new Date('2026-01-01T00:00:00Z'),
        employment_status: 'active',
      },
    });
    await tx.students.create({
      data: {
        id: ids.student,
        tenant_id: ids.tenant,
        organization_id: ids.school,
        admission_number: 'FENCE-1',
        first_name: 'Synthetic',
        last_name: 'Learner',
      },
    });
    await tx.guardians.create({
      data: {
        id: ids.guardian,
        tenant_id: ids.tenant,
        first_name: 'Synthetic',
        last_name: 'Guardian',
        phone_primary: '+254700000000',
      },
    });
    await tx.student_guardians.create({
      data: {
        tenant_id: ids.tenant,
        student_id: ids.student,
        guardian_id: ids.guardian,
        relationship: 'mother',
      },
    });
    for (const [principal, role] of [
      [ids.actor, 'finance_preparer'],
      [ids.admin, 'school_administrator'],
    ] as const) {
      await tx.access_grants.create({
        data: {
          id: principal === ids.actor ? ids.grant : randomUUID(),
          tenant_id: ids.tenant,
          organization_id: ids.school,
          scope_kind: 'SCHOOL',
          principal_id: principal,
          role,
          operations: [...ROLE_CAPABILITIES[role]],
          effective_from: new Date('2026-01-01T00:00:00Z'),
          status: 'ACTIVE',
          granted_by: principal === ids.actor ? ids.admin : ids.actor,
          intent_id: randomUUID(),
          request_digest: '0'.repeat(64),
          grant_key: randomUUID(),
        },
      });
    }
    // Also exercise generation zero by omitting these rows in dedicated cases.
    if (generations)
      await tx.authority_generations.createMany({
        data: [
          {
            tenant_id: ids.tenant,
            subject_kind: 'tenant',
            subject_id: ids.tenant,
            generation: 1n,
            last_reason: 'TENANT_RESTRICTION',
          },
          {
            tenant_id: ids.tenant,
            subject_kind: 'principal',
            subject_id: ids.actor,
            generation: 1n,
            last_reason: 'ROLE',
          },
        ],
      });
  });
  const body: FinanceAdjustmentsRecordSettlementDto = {
    intent_id: randomUUID(),
    kind: 'cash',
    reference_namespace: 'cash_receipt',
    reference: `FENCE-${randomUUID()}`,
    student_id: ids.student,
    payer_ref: ids.guardian,
    captured_on: '2026-12-01',
    amount: '100.00',
    currency: 'KES',
    custody_evidence_ref: 'synthetic-custody-proof',
    custody_holder_id: ids.staff,
  };
  return { ids, body };
}

export type EffectFenceFixture = Awaited<
  ReturnType<typeof seedEffectFenceFixture>
>;

export function barrier() {
  let release: () => void = () => undefined;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { ready, release };
}
