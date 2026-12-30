import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

export interface HeldStructureLine {
  structureId: string;
  /** The term of the invoice that billed it; null for an invoice without one. */
  termId: string | null;
}

interface StructureRef {
  key: string;
  recorded: boolean;
  category: string;
  gradeLevelId: string | null;
}

/** Lineage, kind and grade of each structure, in the school or tenant-wide. */
async function structureRefs(
  tx: Tx,
  school: { tenantId: string; organizationId: string },
  ids: string[],
): Promise<Map<string, StructureRef>> {
  if (ids.length === 0) return new Map();
  const rows = await tx.fee_structures.findMany({
    where: {
      id: { in: ids },
      tenant_id: school.tenantId,
      OR: [
        { organization_id: school.organizationId },
        { organization_id: null },
      ],
    },
    select: {
      id: true,
      lineage_id: true,
      category: true,
      grade_level_id: true,
    },
    take: ids.length,
  });
  return new Map(
    rows.map((row) => [
      row.id,
      {
        key: row.lineage_id ?? row.id,
        recorded: !!row.lineage_id,
        category: row.category.trim().toLowerCase(),
        gradeLevelId: row.grade_level_id,
      },
    ]),
  );
}

const sameKind = (a: StructureRef, b: StructureRef) =>
  a.category === b.category &&
  (!a.gradeLevelId || !b.gradeLevelId || a.gradeLevelId === b.gradeLevelId);

/**
 * features/feature-19 FR-019.a: which of the structure lines were already
 * billed under their lineage, and which may replace a billed fee that nobody
 * recorded. `termBatch` names the per-term lines of a term batch: for them
 * only that term, or an invoice without a term, counts. A billed structure the
 * version still holds is a different fee, not a replaced one.
 */
export async function judgeStructures(
  tx: Tx,
  school: { tenantId: string; organizationId: string },
  lines: ReadonlyArray<{ structureId: string; perTerm: boolean }>,
  held: readonly HeldStructureLine[],
  termId: string | null,
): Promise<{ billed: Set<string>; unrecorded: Set<string> }> {
  const billed = new Set<string>();
  const unrecorded = new Set<string>();
  if (held.length === 0) return { billed, unrecorded };
  const refs = await structureRefs(tx, school, [
    ...new Set([
      ...lines.map((line) => line.structureId),
      ...held.map((row) => row.structureId),
    ]),
  ]);
  const inVersion = new Set(
    lines.map((line) => refs.get(line.structureId)?.key ?? line.structureId),
  );
  for (const line of lines) {
    const ref = refs.get(line.structureId);
    const key = ref?.key ?? line.structureId;
    const counted = held.filter(
      (row) => !line.perTerm || row.termId === null || row.termId === termId,
    );
    const heldRefs = counted.map((row) => ({
      key: refs.get(row.structureId)?.key ?? row.structureId,
      ref: refs.get(row.structureId),
    }));
    if (heldRefs.some((row) => row.key === key)) {
      billed.add(line.structureId);
    } else if (
      ref &&
      !ref.recorded &&
      heldRefs.some(
        (row) => !inVersion.has(row.key) && !!row.ref && sameKind(ref, row.ref),
      )
    ) {
      unrecorded.add(line.structureId);
    }
  }
  return { billed, unrecorded };
}
