/**
 * Who a research project write puts over a student (INV-AUTHZ-358), and the
 * guards an update passes before it is written.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { UpdateResearchProjectDto } from './dto/research-project.dto';
import { assertLiveProgramEnrollment } from './research-project-enrollment-guard';
import {
  assertResearchProjectOrganization,
  assertResearchStaffInOrganization,
} from './research-project-organization-scope.helper';

/**
 * Nobody records themselves as a supervisor. The appointee's account is read
 * from their staff row; both ids are compared lower-cased.
 */
export async function assertNoSelfAppointment(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  appointedStaffIds: ReadonlyArray<string | null | undefined>,
): Promise<void> {
  const actor = actorId.toLowerCase();
  for (const id of appointedStaffIds) {
    if (!id) continue;
    const appointee = await prisma.staff.findFirst({
      where: { id, tenant_id: tenantId },
      select: { user_id: true, profile_id: true },
    });
    // A staff row can tie its holder to an account by either column.
    const accounts = [appointee?.user_id, appointee?.profile_id];
    if (accounts.some((account) => account?.toLowerCase() === actor))
      throw new DomainException(
        ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
        'You cannot appoint yourself as a supervisor',
      );
  }
}

interface HeldProject {
  student_program_enrollment_id: string;
  supervisor_id: string;
  co_supervisor_id: string | null;
  student_program_enrollments: { programs: { organization_id: string } };
}

export async function assertResearchProjectUpdate(
  prisma: PrismaService,
  caller: {
    tenantId: string;
    actorId: string;
    scope: ActorOrganizationScope;
  },
  held: HeldProject,
  dto: UpdateResearchProjectDto,
): Promise<void> {
  const { tenantId, actorId, scope } = caller;
  let organizationId =
    held.student_program_enrollments.programs.organization_id;
  assertResearchProjectOrganization(scope, organizationId);
  // The portal always resends student_program_enrollment_id on edit. Only
  // re-anchor when it changes, and tenant-scope the target enrollment so a
  // caller cannot move a project onto another tenant's enrollment. The live
  // student predicate also blocks re-anchoring work to a withdrawn student.
  const movedTo =
    dto.student_program_enrollment_id !== held.student_program_enrollment_id
      ? dto.student_program_enrollment_id
      : undefined;
  if (movedTo) {
    const enrollment = await assertLiveProgramEnrollment(
      prisma,
      tenantId,
      movedTo,
    );
    organizationId = enrollment.organizationId;
    assertResearchProjectOrganization(scope, organizationId);
  }
  // Same tenant-scope guard as create: validate any client-supplied staff FK
  // before it reaches the DB (both are optional on update).
  for (const staffId of [dto.supervisor_id, dto.co_supervisor_id]) {
    if (staffId)
      await assertResearchStaffInOrganization(
        prisma,
        tenantId,
        staffId,
        organizationId,
      );
  }
  // A slot is a new appointment when it names someone else than it holds, or
  // when the project moves to another enrolment.
  const appointed = (
    [
      [dto.supervisor_id, held.supervisor_id],
      [dto.co_supervisor_id, held.co_supervisor_id],
    ] as const
  ).map(([sent, stored]) => {
    const next = sent === undefined ? stored : sent;
    const repeats = next?.toLowerCase() === stored?.toLowerCase();
    return movedTo || !repeats ? next : null;
  });
  await assertNoSelfAppointment(prisma, tenantId, actorId, appointed);
}
