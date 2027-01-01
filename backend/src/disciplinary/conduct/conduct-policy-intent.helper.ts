import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { CreateConductPolicyVersionDto } from '../dto/conduct-appeal.dto';

const instant = (value: Date | null) => value?.getTime() ?? null;

function content(dto: CreateConductPolicyVersionDto) {
  return {
    organization_id: dto.organization_id.toLowerCase(),
    jurisdiction: dto.jurisdiction,
    effective_from: new Date(dto.effective_from),
    effective_until: dto.effective_until ? new Date(dto.effective_until) : null,
    appeal_window_days: dto.appeal_window_days ?? null,
    proof_standard: dto.proof_standard ?? null,
    aggregate_min_cell_size: dto.aggregate_min_cell_size ?? null,
    allowed_outcome_types: dto.allowed_outcome_types,
  };
}

function refuse(): never {
  throw new ConflictException({ code: 'DUPLICATE_INTENT_DIFFERENT_BODY' });
}

/**
 * FR-027: the intent is the version's identifier. A version is append-only, so
 * a repeat of the same person's same content answers the stored row.
 */
export async function writeOncePerIntent(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  dto: CreateConductPolicyVersionDto,
) {
  const id = dto.intent_id.toLowerCase();
  const wanted = content(dto);
  const stored = async () => {
    const row = await prisma.conduct_policy_versions.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!row) return null;
    const same =
      row.created_by === actorId &&
      row.organization_id === wanted.organization_id &&
      row.jurisdiction === wanted.jurisdiction &&
      instant(row.effective_from) === instant(wanted.effective_from) &&
      instant(row.effective_until) === instant(wanted.effective_until) &&
      row.appeal_window_days === wanted.appeal_window_days &&
      row.proof_standard === wanted.proof_standard &&
      row.aggregate_min_cell_size === wanted.aggregate_min_cell_size &&
      JSON.stringify(row.allowed_outcome_types) ===
        JSON.stringify(wanted.allowed_outcome_types);
    return same ? row : refuse();
  };
  const repeat = await stored();
  if (repeat) return repeat;
  try {
    return await prisma.conduct_policy_versions.create({
      data: { id, tenant_id: tenantId, created_by: actorId, ...wanted },
    });
  } catch (error) {
    const taken =
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002';
    if (!taken) throw error;
    // Lost the race, or the identifier belongs to another tenant's row.
    return (await stored()) ?? refuse();
  }
}
