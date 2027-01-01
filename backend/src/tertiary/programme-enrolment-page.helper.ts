import { applicantIdentity } from './applicant-identity.helper';
import { ApiProperty } from '@nestjs/swagger';
import type { PrismaService } from '../prisma/prisma.service';
import { TertiaryPageQueryDto } from './dto/tertiary-base.dto';
import { keysetPage } from './tertiary-page.helper';
import { resolvePair } from './programme-identity.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  type TertiaryActor,
} from './tertiary-scope.helper';

export class ProgrammeEntry {
  @ApiProperty() case_id!: string;
  @ApiProperty({ type: String, nullable: true }) enrolment_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) admission_number!:
    string | null;
  @ApiProperty({ type: String, nullable: true }) learner_ref!: string | null;
  @ApiProperty({ type: String, nullable: true }) learner!: string | null;
  @ApiProperty({ type: String, nullable: true }) programme!: string | null;
  @ApiProperty({ type: String, nullable: true }) refusal!: string | null;
}
export class ProgrammePage {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ProgrammeEntry] }) data!: ProgrammeEntry[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export async function programmePage(
  db: PrismaService,
  actor: TertiaryActor,
  q: TertiaryPageQueryDto,
  committed: boolean,
): Promise<ProgrammePage> {
  const ctx = await resolveTertiaryCtx(db, actor, q.organization_id);
  const scope = scopeWhere(ctx);
  const page = await keysetPage<{ id: string; case_id?: string }>(
    (p) =>
      committed
        ? db.tertiary_enrolments.findMany({
            ...p,
            where: { ...scope, state: 'COMMITTED' },
            select: { id: true, case_id: true },
            take: p.take,
          })
        : db.tertiary_admission_cases.findMany({
            ...p,
            where: { ...scope, status: 'OFFER_ACCEPTED' },
            select: { id: true },
            take: p.take,
          }),
    q.limit,
    q.after,
  );
  const data: ProgrammeEntry[] = [];
  for (const row of page.data) {
    const case_id = row.case_id ?? row.id;
    const enrolment = await db.tertiary_enrolments.findFirst({
      where: { ...scope, case_id },
      select: { id: true, learner_ref: true },
    });
    if (!committed && enrolment) continue;
    const admission = await db.tertiary_admission_cases.findFirst({
      where: { ...scope, id: case_id },
      select: {
        applicant_ref: true,
        applicant_user_id: true,
        offering_id: true,
        evidence_status: true,
      },
    });
    if (admission && (await applicantIdentity(db, ctx, admission)) === 'self')
      continue;
    const pair =
      admission && admission.evidence_status === 'VALID'
        ? await resolvePair(db, ctx, admission)
        : { reason: 'The evidence is not valid.' };
    const identifier =
      enrolment &&
      pair.reason === null &&
      pair.learner.id === enrolment.learner_ref
        ? await db.tertiary_admission_identifiers.findFirst({
            where: { ...scope, enrolment_id: enrolment.id },
            select: { admission_number: true },
          })
        : null;
    const refusal =
      pair.reason !== null
        ? pair.reason
        : enrolment && enrolment.learner_ref !== pair.learner.id
          ? 'The learner reference differs from the offer.'
          : null;
    data.push({
      case_id,
      enrolment_id: enrolment?.id ?? null,
      admission_number: identifier?.admission_number ?? null,
      refusal,
      learner_ref: pair.reason === null ? pair.learner.id : null,
      learner:
        pair.reason === null
          ? `${pair.learner.first_name} ${pair.learner.last_name}`
          : null,
      programme: pair.reason === null ? pair.programme.name : null,
    });
  }
  return { pagination: 'LIVE_KEYSET', data, next_cursor: page.next_cursor };
}
