import {
  ConflictException,
  ForbiddenException,
  HttpException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  OfferingPublishInput,
  OfferingPublishRefusal,
} from '../academic/tertiary-registration.helper';
import { assignWithinWorkload } from '../academic/tertiary-registration.helper';
import { readLecturerQualifications } from './university-catalogue-reads.helper';
import type { PublishOfferingDto } from './dto/tertiary-offering-publication.dto';
import {
  currentWorkloadRule,
  lecturerAssignments,
  type OfferingLoad,
} from './university-lecturer-assignment.helper';

/** Maps each publishOffering refusal to its coded HTTP error. */
export const OFFERING_PUBLISH_REFUSALS: Record<
  OfferingPublishRefusal,
  () => HttpException
> = {
  publish_authority_missing: () =>
    new ForbiddenException({ code: 'OFFERING_PUBLISH_AUTHORITY_REFUSED' }),
  catalogue_version_stale: () =>
    new ConflictException({
      code: 'OFFERING_CATALOGUE_VERSION_STALE',
      message: 'The catalogue publication or programme is not the current one',
    }),
  programme_version_stale: () =>
    new ConflictException({
      code: 'OFFERING_PROGRAMME_VERSION_STALE',
      message: 'The programme version is not the latest',
    }),
  period_version_stale: () =>
    new ConflictException({
      code: 'OFFERING_PERIOD_VERSION_STALE',
      message: 'The academic period version is not the latest',
    }),
  provider_not_admitted: () =>
    new UnprocessableEntityException({
      code: 'OFFERING_PROVIDER_NOT_ADMITTED',
      message: 'The delivery provider is not admitted for this school',
    }),
  lecturer_not_qualified: () =>
    new UnprocessableEntityException({
      code: 'OFFERING_LECTURER_NOT_QUALIFIED',
      message: 'A lecturer is not currently qualified for this programme',
    }),
  lecturer_assignment_stale: () =>
    new ConflictException({
      code: 'OFFERING_LECTURER_ASSIGNMENT_STALE',
      message: 'A lecturer is not a current staff member of this school',
    }),
  lecturer_workload_exceeded: () =>
    new ConflictException({
      code: 'OFFERING_LECTURER_WORKLOAD_EXCEEDED',
      message: 'A lecturer would exceed the effective workload rule',
    }),
  override_exceeds_safety: () =>
    new UnprocessableEntityException({
      code: 'OFFERING_OVERRIDE_EXCEEDS_SAFETY',
      message: 'The capacity override exceeds physical or safety capacity',
    }),
};

type Leaf = { tenant_id: string; organization_id: string };

/** Version currency of the exact catalogue, programme and period the offering binds. */
export async function versionCurrency(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  dto: PublishOfferingDto,
): Promise<
  Pick<
    OfferingPublishInput,
    'catalogueCurrent' | 'programmeCurrent' | 'periodCurrent'
  >
> {
  const [catalogue, programme, period] = await Promise.all([
    tx.tertiary_catalogue_publications.findFirst({
      where: leaf,
      orderBy: { publication_version: 'desc' },
      select: { publication_version: true, manifest: true },
    }),
    tx.tertiary_programme_versions.findFirst({
      where: { ...leaf, programme_key: dto.programme_key },
      orderBy: { version: 'desc' },
      select: { version: true },
    }),
    tx.tertiary_academic_period_versions.findFirst({
      where: { ...leaf, period_key: dto.period_key },
      orderBy: { version: 'desc' },
      select: { version: true },
    }),
  ]);
  const manifest = Array.isArray(catalogue?.manifest)
    ? (catalogue.manifest as Array<{ kind?: string; id?: string }>)
    : [];
  return {
    catalogueCurrent:
      catalogue?.publication_version === dto.catalogue_publication_version &&
      manifest.some(
        (m) => m.kind === 'programme' && m.id === dto.programme_key,
      ),
    programmeCurrent: programme?.version === dto.programme_version,
    periodCurrent: period?.version === dto.period_version,
  };
}

export async function providerAdmitted(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  code: string,
  today: Date,
): Promise<boolean> {
  const row = await tx.tertiary_delivery_providers.findFirst({
    where: {
      ...leaf,
      provider_code: code,
      revoked_at: null,
      admitted_from: { lte: today },
    },
    select: { id: true },
  });
  return row !== null;
}

/** Per-lecturer qualification, assignment currency and workload for one offering load. */
export async function lecturerFacts(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  dto: PublishOfferingDto,
  load: OfferingLoad,
  today: Date,
): Promise<OfferingPublishInput['lecturers']> {
  if (dto.lecturer_ids.length === 0) return [];
  const rule = await currentWorkloadRule(tx, leaf, today);
  if (rule.maxCourses === undefined) {
    throw new UnprocessableEntityException({
      code: 'WORKLOAD_RULE_UNCONFIGURED',
      message: 'No workload rule version is configured for this school',
    });
  }
  const staff = await tx.staff.findMany({
    where: { ...leaf, id: { in: dto.lecturer_ids } },
    select: { id: true, employment_status: true },
    // staff.id is unique, so at most one row per requested lecturer id.
    take: dto.lecturer_ids.length,
  });
  const quals = await readLecturerQualifications(
    tx,
    leaf,
    dto.lecturer_ids,
    dto.programme_key,
    today,
  );
  const facts: OfferingPublishInput['lecturers'] = [];
  for (const id of dto.lecturer_ids) {
    const member = staff.find((s) => s.id === id);
    if (!member) {
      throw new UnprocessableEntityException({
        code: 'OFFERING_LECTURER_NOT_FOUND',
        message: 'A lecturer is not defined in this school',
      });
    }
    const current = await lecturerAssignments(tx, leaf, id);
    const next = {
      schoolId: leaf.organization_id,
      courseId: dto.offering_id,
      creditHundredths: load.creditHundredths,
      contactHundredths: load.contactHundredths,
    };
    facts.push({
      id,
      qualified: quals.some(
        (q) =>
          q.staff_id === id && (!q.effective_to || q.effective_to >= today),
      ),
      assignmentCurrent: member.employment_status === 'active',
      workloadOk:
        assignWithinWorkload(current, next, rule).status === 'assigned',
    });
  }
  return facts;
}

/** Both slot bounds or neither, and the end strictly after the start. */
export function assertSlotValid(dto: PublishOfferingDto): void {
  const start = dto.slot_starts_at;
  const end = dto.slot_ends_at;
  if ((start === undefined) !== (end === undefined)) {
    throw slotInvalid('Give both slot bounds or neither');
  }
  if (start && end && new Date(end) <= new Date(start)) {
    throw slotInvalid('The slot must end after it starts');
  }
}

function slotInvalid(message: string): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: 'OFFERING_SLOT_INVALID',
    message,
  });
}
