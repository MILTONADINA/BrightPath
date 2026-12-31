import type { Prisma } from '@prisma/client';
import { readCompleteSet } from '../common/complete-read.helper';
import { listProgrammes } from '../institution-rules/academic-programme-read.helper';
import type {
  DraftChoiceKind,
  StaffChoiceDto,
} from './dto/tertiary-staff-choices.dto';
import { UNIVERSITY_READ_BUDGET } from './university-catalogue-reads.helper';

type Tx = Prisma.TransactionClient;
type Leaf = { tenant_id: string; organization_id: string };

interface DraftRow {
  key: string;
  version: number;
  actor_id: string;
  needs: string[];
}

/** The latest version by key; "you" covers every version, as publication does. */
function latestDrafts(
  rows: DraftRow[],
  kind: 'course' | 'programme',
  userId: string,
): StaffChoiceDto[] {
  const latest = new Map<string, DraftRow>();
  for (const row of rows)
    if ((latest.get(row.key)?.version ?? 0) < row.version)
      latest.set(row.key, row);
  const mine = new Set(
    rows.filter((row) => row.actor_id === userId).map((row) => row.key),
  );
  return [...latest.values()].map((row) => ({
    id: row.key,
    label: `${row.key} (v${row.version})`,
    version: row.version,
    kind,
    depends_on: row.needs,
    drafted_by_you: mine.has(row.key),
  }));
}

export async function courseDraftChoices(tx: Tx, leaf: Leaf, userId: string) {
  const rows = await readCompleteSet(
    'the course drafts of the school',
    (take, cursor) =>
      tx.tertiary_course_versions.findMany({
        where: leaf,
        select: {
          id: true,
          course_key: true,
          version: true,
          actor_id: true,
          prerequisites: true,
          corequisites: true,
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
  return latestDrafts(
    rows.map((row) => ({
      key: row.course_key,
      version: row.version,
      actor_id: row.actor_id,
      needs: [...new Set([...row.prerequisites, ...row.corequisites])],
    })),
    'course',
    userId,
  );
}

export async function programmeDraftChoices(
  tx: Tx,
  leaf: Leaf,
  userId: string,
) {
  const rows = await readCompleteSet(
    'the programme drafts of the school',
    (take, cursor) =>
      tx.tertiary_programme_versions.findMany({
        where: leaf,
        select: {
          id: true,
          programme_key: true,
          version: true,
          actor_id: true,
          components: true,
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
  return latestDrafts(
    rows.map((row) => ({
      key: row.programme_key,
      version: row.version,
      actor_id: row.actor_id,
      needs: row.components,
    })),
    'programme',
    userId,
  );
}

/** The school's programmes in force and offered: what a draft may version. */
async function academicProgrammes(
  tx: Tx,
  leaf: Leaf,
): Promise<StaffChoiceDto[]> {
  const scope = {
    tenantId: leaf.tenant_id,
    organizationId: leaf.organization_id,
  };
  const choices: StaffChoiceDto[] = [];
  let cursor: string | undefined;
  do {
    const page = await listProgrammes(tx, scope, { limit: 100, cursor });
    for (const item of page.items)
      if (item.is_offered && item.version_no !== null)
        choices.push({ id: item.id, label: `${item.name} (${item.code})` });
    cursor = page.next_cursor ?? undefined;
  } while (cursor);
  return choices;
}

/** The load kinds the school's policy in force declares; none without one. */
async function loadKinds(tx: Tx, leaf: Leaf): Promise<StaffChoiceDto[]> {
  const policy = await tx.tertiary_registration_policies.findFirst({
    where: { ...leaf, effective_from: { lte: new Date() } },
    orderBy: { version: 'desc' },
    select: { load_limits: true },
  });
  const limits = policy?.load_limits;
  return limits && typeof limits === 'object' && !Array.isArray(limits)
    ? Object.keys(limits).map((kind) => ({
        id: kind,
        label: kind.replace(/_/g, ' '),
      }))
    : [];
}

export function draftChoices(
  tx: Tx,
  leaf: Leaf,
  userId: string,
  kind: DraftChoiceKind,
): Promise<StaffChoiceDto[]> {
  if (kind === 'course') return courseDraftChoices(tx, leaf, userId);
  if (kind === 'programme') return programmeDraftChoices(tx, leaf, userId);
  if (kind === 'academic_programme') return academicProgrammes(tx, leaf);
  return loadKinds(tx, leaf);
}
