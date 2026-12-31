import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import type { CreateTvetAccommodationRequestDto } from '../dto/tvet-accommodation-request.dto';
import type { TvetAccommodationCaller } from './tvet-accommodation-requests.service';
import { assertTvetAccommodationDefined } from './tvet-competency-accommodation';
import { writeTvetCompetencyAudit } from './tvet-competency-audit.helper';
import {
  resolveTvetCompetencyReplay,
  tvetCompetencyRequestDigest,
} from './tvet-competency-intent';
import {
  assertTvetCompetencyStudent,
  loadTvetCompetencyRule,
} from './tvet-competency-scope';

/** Enters one request. Neither the answer nor the audit names the reason. */
export async function enterTvetAccommodationRequest(
  prisma: PrismaService,
  caller: TvetAccommodationCaller,
  dto: CreateTvetAccommodationRequestDto,
) {
  const scope = {
    tenant_id: caller.tenantId,
    organization_id: caller.organizationId,
  };
  const digest = tvetCompetencyRequestDigest(
    'accommodation.request',
    { requested_by: caller.userId },
    dto,
  );
  const prior = await prisma.competency_accommodation_requests.findFirst({
    where: { ...scope, intent_id: dto.intent_id },
    select: { id: true, accommodation_key: true, request_digest: true },
  });
  if (resolveTvetCompetencyReplay(prior, digest) && prior)
    return { id: prior.id, accommodation_key: prior.accommodation_key };
  await assertTvetCompetencyStudent(prisma, caller, dto.student_id);
  const unit = await prisma.competency_unit_versions.findFirst({
    where: { ...scope, id: dto.unit_version_id, state: 'published' },
    select: { id: true, rule_version_id: true },
  });
  if (!unit) throw new NotFoundException('Not found');
  const rule = await loadTvetCompetencyRule(
    prisma,
    caller,
    unit.rule_version_id,
  );
  assertTvetAccommodationDefined(rule, dto.accommodation_key);
  return prisma.$transaction(async (tx) => {
    const row = await tx.competency_accommodation_requests.create({
      data: {
        ...scope,
        student_id: dto.student_id,
        unit_version_id: unit.id,
        rule_version_id: rule.id,
        accommodation_key: dto.accommodation_key,
        reason: dto.reason,
        requested_by: caller.userId,
        intent_id: dto.intent_id,
        request_digest: digest,
      },
      select: { id: true, accommodation_key: true },
    });
    await writeTvetCompetencyAudit(
      tx,
      caller,
      caller.userId,
      'tvet.accommodation.request',
      'competency_accommodation_requests',
      row.id,
      { unit_version_id: unit.id, rule_version_id: rule.id },
    );
    return row;
  });
}
