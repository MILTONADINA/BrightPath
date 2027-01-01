import { NotFoundException } from '@nestjs/common';
import type { Prisma as Prisma_ } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  decidePartitions,
  loadPrincipalGrants,
} from './conduct/conduct-purpose-access.helper';
import { findHearingPage, findIncidentPage } from './disciplinary-page.helper';
import {
  type DisciplineActor,
  incidentLeafWhere,
} from './disciplinary-sanction-update.helper';

const STUDENT_SELECT = {
  select: {
    id: true,
    first_name: true,
    last_name: true,
    admission_number: true,
  },
} as const;

/**
 * FR-005 / FR-008 / FR-021 (BP-BLUEPRINT-0738-001): witness identities
 * (`behavior_incidents.witnesses`) and hearing witness statements
 * (`disciplinary_hearings.witness_statements`) sit in the `witness` purpose
 * partition. General incident access on the legacy routes never discloses
 * them: they are returned only where the caller holds an exact current
 * `witness` grant for the case's tenant and school leaf (the same policy the
 * conduct witness route enforces). A role grants nothing; an unresolvable
 * school leaf withholds (fail closed). Withheld fields read `null`.
 */

type Prisma = Pick<PrismaService, 'conduct_purpose_grants' | 'students'>;

interface HearingLike {
  witness_statements?: unknown;
}

interface IncidentLike {
  id?: string;
  student_id: string;
  witnesses?: string | null;
  disciplinary_hearings?: HearingLike[];
}

interface HearingWithIncident extends HearingLike {
  behavior_incidents?: IncidentLike | null;
}

function carriesWitnessData(incident: IncidentLike): boolean {
  return (
    incident.witnesses != null ||
    (incident.disciplinary_hearings ?? []).some(
      (h) => h.witness_statements != null,
    )
  );
}

/** Which records of which school leaves a current `witness` grant covers. */
async function witnessCover(
  prisma: Prisma,
  actor: DisciplineActor,
  organizationIds: string[],
  at: Date,
): Promise<(organizationId: string, incidentId?: string) => boolean> {
  const grants = await loadPrincipalGrants(
    prisma,
    actor.tenantId,
    actor.actorId,
    organizationIds,
    at,
  );
  return (organizationId, incidentId) =>
    decidePartitions(
      grants,
      actor.actorId,
      actor.tenantId,
      organizationId,
      at,
      incidentId ?? null,
    ).granted.includes('witness');
}

/** Which of these cases the caller may see witness data for. */
async function disclosable(
  prisma: Prisma,
  actor: DisciplineActor,
  incidents: readonly IncidentLike[],
  at: Date,
): Promise<(incident: IncidentLike) => boolean> {
  const none = () => false;
  const withData = incidents.filter(carriesWitnessData);
  if (withData.length === 0) return none;
  const ids = [...new Set(withData.map((i) => i.student_id))].filter(Boolean);
  if (ids.length === 0) return none;
  const students = await prisma.students.findMany({
    where: { tenant_id: actor.tenantId, id: { in: ids } },
    select: { id: true, organization_id: true },
    take: ids.length,
  });
  if (students.length === 0) return none;
  const covers = await witnessCover(
    prisma,
    actor,
    [...new Set(students.map((s) => s.organization_id))],
    at,
  );
  const school = new Map(students.map((s) => [s.id, s.organization_id]));
  return (incident) => {
    const organizationId = school.get(incident.student_id);
    return !!organizationId && covers(organizationId, incident.id);
  };
}

function withheldIncident<T extends IncidentLike>(incident: T): T {
  const out: T = { ...incident, witnesses: null };
  if (incident.disciplinary_hearings) {
    out.disciplinary_hearings = incident.disciplinary_hearings.map((h) => ({
      ...h,
      witness_statements: null,
    }));
  }
  return out;
}

/** Withhold witness fields on incidents the caller holds no witness grant for. */
export async function withholdIncidentWitnesses<T extends IncidentLike>(
  prisma: Prisma,
  actor: DisciplineActor,
  incidents: readonly T[],
): Promise<T[]> {
  const at = new Date();
  const allowed = await disclosable(prisma, actor, incidents, at);
  return incidents.map((incident) =>
    allowed(incident) ? incident : withheldIncident(incident),
  );
}

/** Rows (hearings, sanctions) that carry their parent incident. */
interface WithParent {
  behavior_incidents?: IncidentLike | null;
}

async function withholdByParent<T extends WithParent>(
  prisma: Prisma,
  actor: DisciplineActor,
  rows: readonly T[],
  withhold: (row: T) => T,
): Promise<T[]> {
  const at = new Date();
  const parents = rows.map((row) => ({
    // A record grant counts only where the row names its incident.
    id:
      row.behavior_incidents?.id ??
      (row as { incident_id?: string }).incident_id,
    student_id: row.behavior_incidents?.student_id ?? '',
    witnesses: row.behavior_incidents?.witnesses ?? null,
    disciplinary_hearings: [row as HearingLike],
  }));
  const allowed = await disclosable(prisma, actor, parents, at);
  return rows.map((row, index) => {
    const parent = row.behavior_incidents;
    if (parent && allowed(parents[index])) return row;
    const out = withhold(row);
    return parent
      ? { ...out, behavior_incidents: { ...parent, witnesses: null } }
      : out;
  });
}

/** Hearing rows: their statements and the parent incident's witnesses. */
export function withholdHearingWitnesses<T extends HearingWithIncident>(
  prisma: Prisma,
  actor: DisciplineActor,
  hearings: readonly T[],
): Promise<T[]> {
  return withholdByParent(prisma, actor, hearings, (h) => ({
    ...h,
    witness_statements: null,
  }));
}

/** Sanction rows: the parent incident's witnesses. */
export function withholdSanctionWitnesses<T extends WithParent>(
  prisma: Prisma,
  actor: DisciplineActor,
  sanctions: readonly T[],
): Promise<T[]> {
  return withholdByParent(prisma, actor, sanctions, (row) => ({ ...row }));
}

/** One legacy incident in the caller's leaf, witness partition gated. */
export async function findIncidentWithWitnessGate(
  prisma: PrismaService,
  id: string,
  actor: DisciplineActor,
  scope: ActorOrganizationScope,
) {
  const own = { where: { tenant_id: actor.tenantId }, take: 100 };
  const incident = await prisma.behavior_incidents.findFirst({
    where: { id, ...incidentLeafWhere(actor.tenantId, scope) },
    include: {
      students: STUDENT_SELECT,
      discipline_actions: own,
      disciplinary_hearings: own,
      disciplinary_sanctions: own,
    },
  });
  if (!incident) throw new NotFoundException('Incident not found');
  const [gated] = await withholdIncidentWitnesses(prisma, actor, [incident]);
  return gated;
}

type PageFilters = { page?: number; limit?: number } | undefined;

/** Incident list page with the witness partition gated per case. */
export async function incidentPageWithWitnessGate(
  prisma: PrismaService,
  actor: DisciplineActor,
  where: Prisma_.behavior_incidentsWhereInput,
  filters: PageFilters,
) {
  const page = await findIncidentPage(
    prisma,
    where,
    filters?.page,
    filters?.limit,
  );
  return {
    ...page,
    data: await withholdIncidentWitnesses(prisma, actor, page.data),
  };
}

/** Hearing list page with the witness partition gated per case. */
export async function hearingPageWithWitnessGate(
  prisma: PrismaService,
  actor: DisciplineActor,
  where: Prisma_.disciplinary_hearingsWhereInput,
  filters: PageFilters,
) {
  const page = await findHearingPage(
    prisma,
    where,
    filters?.page,
    filters?.limit,
  );
  return {
    ...page,
    data: await withholdHearingWitnesses(prisma, actor, page.data),
  };
}

/** A sanction list page with the parent incident's witnesses gated per case. */
export async function withholdSanctionPage<T extends WithParent>(
  prisma: Prisma,
  actor: DisciplineActor,
  page: { data: T[]; meta: unknown },
) {
  return {
    ...page,
    data: await withholdSanctionWitnesses(prisma, actor, page.data),
  };
}
