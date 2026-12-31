import type { Prisma } from '@prisma/client';
import { readCompleteSet } from '../common/complete-read.helper';
import type {
  OfferingChoiceKind,
  StaffChoiceDto,
} from './dto/tertiary-staff-choices.dto';
import {
  isCurrentlyAccepted,
  latestQualificationFacts,
} from './qualifications/governed-qualification-reads.helper';
import { UNIVERSITY_READ_BUDGET } from './university-catalogue-reads.helper';
import { programmeDraftChoices } from './university-draft-choices.helper';

type Tx = Prisma.TransactionClient;
type Leaf = { tenant_id: string; organization_id: string };

/** Active offerings of the school that nobody has published yet. */
async function offerings(tx: Tx, leaf: Leaf): Promise<StaffChoiceDto[]> {
  const rows = await readCompleteSet(
    'the offerings of the school',
    (take, cursor) =>
      tx.course_offerings.findMany({
        where: { ...leaf, is_active: true },
        select: {
          id: true,
          semester: true,
          courses: { select: { course_code: true, course_name: true } },
          academic_years: { select: { name: true } },
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
  if (!rows.length) return [];
  const published = await tx.tertiary_offering_publications.findMany({
    where: { ...leaf, offering_id: { in: rows.map((row) => row.id) } },
    select: { offering_id: true },
    // unique (tenant_id, offering_id): one publication per offering.
    take: rows.length,
  });
  const taken = new Set(published.map((row) => row.offering_id));
  return rows
    .filter((row) => !taken.has(row.id))
    .map((row) => ({
      id: row.id,
      label: `${row.courses.course_code} ${row.courses.course_name}, ${row.academic_years.name} semester ${row.semester}`,
    }));
}

/** Programmes of the current catalogue, at the version a publication must name. */
async function programmes(
  tx: Tx,
  leaf: Leaf,
  userId: string,
): Promise<StaffChoiceDto[]> {
  const catalogue = await tx.tertiary_catalogue_publications.findFirst({
    where: leaf,
    orderBy: { publication_version: 'desc' },
    select: { publication_version: true, manifest: true },
  });
  if (!catalogue || !Array.isArray(catalogue.manifest)) return [];
  const listed = new Set(
    (catalogue.manifest as Array<{ kind?: string; id?: string }>)
      .filter((item) => item?.kind === 'programme')
      .map((item) => item.id),
  );
  return (await programmeDraftChoices(tx, leaf, userId))
    .filter((row) => listed.has(row.id))
    .map(({ id, label, version }) => ({
      id,
      label,
      version,
      catalogue_version: catalogue.publication_version,
    }));
}

/** Academic periods that have not ended, at their latest version. */
async function periods(tx: Tx, leaf: Leaf): Promise<StaffChoiceDto[]> {
  const rows = await readCompleteSet(
    'the academic periods of the school',
    (take, cursor) =>
      tx.tertiary_academic_period_versions.findMany({
        where: leaf,
        select: {
          id: true,
          period_key: true,
          version: true,
          start_date: true,
          end_date: true,
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
  const latest = new Map<string, (typeof rows)[number]>();
  for (const row of rows)
    if ((latest.get(row.period_key)?.version ?? 0) < row.version)
      latest.set(row.period_key, row);
  const day = (date: Date) => date.toISOString().slice(0, 10);
  const today = day(new Date());
  return [...latest.values()]
    .filter((row) => day(row.end_date) >= today)
    .map((row) => ({
      id: row.period_key,
      label: `${row.period_key}: ${day(row.start_date)} to ${day(row.end_date)}`,
      version: row.version,
    }));
}

/** J151: the codes of the providers admitted now. */
async function providers(tx: Tx, leaf: Leaf): Promise<StaffChoiceDto[]> {
  const now = new Date();
  const rows = await latestQualificationFacts(
    tx,
    leaf,
    'delivery_provider',
    {},
  );
  const codes = rows
    .filter((row) => isCurrentlyAccepted(row, now))
    .map((row) => row.criterion);
  return [...new Set(codes)].map((code) => ({ id: code, label: code }));
}

/** J150: active staff with a current accepted qualification for the programme. */
async function lecturers(
  tx: Tx,
  leaf: Leaf,
  programmeKey?: string,
): Promise<StaffChoiceDto[]> {
  if (!programmeKey) return [];
  const version = await tx.tertiary_programme_versions.findFirst({
    where: { ...leaf, programme_key: programmeKey },
    orderBy: { version: 'desc' },
    select: { academic_program_id: true },
  });
  if (!version?.academic_program_id) return [];
  const now = new Date();
  const qualified = [
    ...new Set(
      (
        await latestQualificationFacts(
          tx,
          leaf,
          'lecturer_qualification',
          {},
          version.academic_program_id,
        )
      )
        .filter((row) => isCurrentlyAccepted(row, now))
        .map((row) => row.subject_id),
    ),
  ];
  if (!qualified.length) return [];
  const staff = await tx.staff.findMany({
    where: {
      ...leaf,
      id: { in: qualified },
      deleted_at: null,
      employment_status: 'active',
    },
    select: { id: true, staff_number: true, user_id: true },
    // staff.id is unique: at most one row per qualified id.
    take: qualified.length,
  });
  const names = await tx.profiles.findMany({
    where: { ...leaf, id: { in: staff.map((s) => s.user_id) } },
    select: { id: true, full_name: true },
    take: staff.length,
  });
  const nameOf = new Map(names.map((n) => [n.id, n.full_name]));
  return staff.map((s) => ({
    id: s.id,
    label: `${nameOf.get(s.user_id) ?? 'Unnamed'} (${s.staff_number})`,
  }));
}

export function offeringChoices(
  tx: Tx,
  leaf: Leaf,
  userId: string,
  kind: OfferingChoiceKind,
  programmeKey?: string,
): Promise<StaffChoiceDto[]> {
  if (kind === 'offering') return offerings(tx, leaf);
  if (kind === 'programme') return programmes(tx, leaf, userId);
  if (kind === 'period') return periods(tx, leaf);
  if (kind === 'provider') return providers(tx, leaf);
  return lecturers(tx, leaf, programmeKey);
}
