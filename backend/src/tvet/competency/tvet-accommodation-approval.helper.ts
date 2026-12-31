import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import type { ApproveTvetAccommodationRequestDto } from '../dto/tvet-accommodation-request.dto';
import type { TvetAccommodationCaller } from './tvet-accommodation-requests.service';
import { stripTvetDigest } from './tvet-competency-attempts.helper';
import { writeTvetCompetencyAudit } from './tvet-competency-audit.helper';
import {
  resolveTvetCompetencyReplay,
  tvetCompetencyRequestDigest,
} from './tvet-competency-intent';
import {
  isTvetCompetencyUniqueViolation,
  requireTvetCompetencyStaff,
} from './tvet-competency-scope';

const SELECT = {
  id: true,
  student_id: true,
  unit_version_id: true,
  rule_version_id: true,
  accommodation_key: true,
  approved_by: true,
  approval_reference: true,
  withdrawn: true,
  supersedes: true,
  created_at: true,
  request_digest: true,
} as const;

const decided = () => new ConflictException('This request is already approved');

/**
 * Appends the accommodation record of one request. The person who entered the
 * request cannot approve it, and a request is approved once.
 */
export async function approveTvetAccommodationRequest(
  prisma: PrismaService,
  caller: TvetAccommodationCaller,
  requestId: string,
  dto: ApproveTvetAccommodationRequestDto,
) {
  const scope = {
    tenant_id: caller.tenantId,
    organization_id: caller.organizationId,
  };
  const asked = await prisma.competency_accommodation_requests.findFirst({
    where: { ...scope, id: requestId },
    select: {
      id: true,
      student_id: true,
      unit_version_id: true,
      rule_version_id: true,
      accommodation_key: true,
      requested_by: true,
    },
  });
  if (!asked) throw new NotFoundException('Not found');
  if (asked.requested_by === caller.userId) {
    throw new ForbiddenException({
      code: ErrorCode.OPERATION_NOT_PERMITTED,
      message: 'A request is approved by a different person',
    });
  }
  const digest = tvetCompetencyRequestDigest(
    'accommodation.request.approve',
    { request_id: asked.id, approved_by: caller.userId },
    dto,
  );
  const prior = await prisma.competency_accommodations.findFirst({
    where: { ...scope, intent_id: dto.intent_id },
    select: SELECT,
  });
  if (resolveTvetCompetencyReplay(prior, digest) && prior)
    return stripTvetDigest(prior);
  const already = await prisma.competency_accommodations.findFirst({
    where: { ...scope, request_id: asked.id },
    select: { id: true },
  });
  if (already) throw decided();
  const staffId = await requireTvetCompetencyStaff(
    prisma,
    caller,
    caller.userId,
  );
  try {
    return await prisma.$transaction(async (tx) => {
      const row = await tx.competency_accommodations.create({
        data: {
          ...scope,
          request_id: asked.id,
          student_id: asked.student_id,
          unit_version_id: asked.unit_version_id,
          rule_version_id: asked.rule_version_id,
          accommodation_key: asked.accommodation_key,
          approved_by: staffId,
          approval_reference: dto.approval_reference,
          withdrawn: false,
          supersedes: null,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
        select: SELECT,
      });
      await writeTvetCompetencyAudit(
        tx,
        caller,
        caller.userId,
        'tvet.accommodation.approve',
        'competency_accommodations',
        row.id,
        { request_id: asked.id, unit_version_id: asked.unit_version_id },
      );
      return stripTvetDigest(row);
    });
  } catch (error) {
    if (!isTvetCompetencyUniqueViolation(error)) throw error;
    throw decided();
  }
}
