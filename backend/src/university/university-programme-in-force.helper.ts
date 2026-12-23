import type { PrismaService } from '../prisma/prisma.service';

/**
 * STRUCT-PROG-003: a programme is named by its version in force, the highest
 * published version of that tenant and school whose effective_from has passed.
 * A draft is only reached through the publication that names it. Three reads,
 * whatever the number of rows.
 */

interface ProgrammeOfSchool {
  programmeId: string;
  organizationId: string;
}

async function programmeNamesInForce(
  prisma: PrismaService,
  tenantId: string,
  programmes: ProgrammeOfSchool[],
  at: Date,
): Promise<Map<string, string>> {
  const schools = new Map(
    programmes.map((p) => [p.programmeId, p.organizationId]),
  );
  if (!schools.size) return new Map();
  const latest = await prisma.academic_programme_versions.groupBy({
    by: ['programme_id'],
    where: {
      tenant_id: tenantId,
      OR: [...schools].map(([programme_id, organization_id]) => ({
        programme_id,
        organization_id,
      })),
      effective_from: { lte: at },
    },
    _max: { version_no: true },
  });
  const latestNo = new Map(
    latest.map((row) => [row.programme_id, row._max.version_no]),
  );
  // Built from `schools` so that no predicate can be undefined: Prisma drops
  // an undefined one.
  const current = [...schools].flatMap(([programme_id, organization_id]) => {
    const version_no = latestNo.get(programme_id);
    return version_no ? [{ programme_id, organization_id, version_no }] : [];
  });
  if (!current.length) return new Map();
  const versions = await prisma.academic_programme_versions.findMany({
    where: { tenant_id: tenantId, OR: current },
    take: current.length,
  });
  const drafts = await prisma.academic_programme_drafts.findMany({
    where: {
      tenant_id: tenantId,
      OR: versions.map((v) => ({
        id: v.draft_id,
        organization_id: v.organization_id,
      })),
    },
    select: { id: true, name: true },
    take: versions.length,
  });
  const nameOfDraft = new Map(drafts.map((d) => [d.id, d.name]));
  return new Map(
    versions.flatMap((v): [string, string][] => {
      const name = nameOfDraft.get(v.draft_id);
      return name === undefined ? [] : [[v.programme_id, name]];
    }),
  );
}

interface RowWithProgramme {
  program_id: string;
  academic_programs: {
    name: string;
    academic_departments?: {
      faculties?: { organization_id: string | null };
    };
  };
}

/**
 * The rows with each programme named by its version in force in the programme's
 * own school; a programme with none keeps the name on its record.
 */
export async function withProgrammeNamesInForce<Row extends RowWithProgramme>(
  prisma: PrismaService,
  tenantId: string,
  rows: Row[],
  at: Date = new Date(),
) {
  const names = await programmeNamesInForce(
    prisma,
    tenantId,
    rows.flatMap((row) => {
      const organizationId =
        row.academic_programs.academic_departments?.faculties?.organization_id;
      return organizationId
        ? [{ programmeId: row.program_id, organizationId }]
        : [];
    }),
    at,
  );
  return rows.map((row) => ({
    ...row,
    academic_programs: {
      name: names.get(row.program_id) ?? row.academic_programs.name,
    },
  }));
}
