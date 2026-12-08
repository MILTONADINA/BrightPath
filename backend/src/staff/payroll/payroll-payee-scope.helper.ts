import { NotFoundException } from '@nestjs/common';
import type { PayrollDb, PayrollRowScope } from './payroll-run-hydrate.helper';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function payeeNotFound(): NotFoundException {
  return new NotFoundException({ code: 'NOT_FOUND' });
}

export function assertPayrollPayeeReference(id: string): void {
  if (!UUID.test(id)) throw payeeNotFound();
}

/** A reference, never bank details supplied by the payroll preparer. */
export async function resolvePayrollPayee(
  db: PayrollDb,
  scope: PayrollRowScope,
  member: { employeeId: string; payeeAccountId: string },
) {
  // Refuse malformed UUIDs without passing them to PostgreSQL's UUID cast.
  assertPayrollPayeeReference(member.payeeAccountId);
  const payee = await db.payroll_payee_accounts.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      employee_id: member.employeeId,
      id: member.payeeAccountId,
    },
  });
  if (!payee) throw payeeNotFound();
  return payee;
}
