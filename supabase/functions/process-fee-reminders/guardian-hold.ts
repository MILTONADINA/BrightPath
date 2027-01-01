// Feature 21 P3-34: a guardian hold on the learner stops the use of the address
// typed free on the learner. The edge function cannot tell whose it is, so any
// hold, or a failed read, drops it and the learner's own profile is used.

interface HoldReader {
  from(table: string): {
    select(columns: string): {
      eq(column: string, value: string): {
        eq(column: string, value: string): {
          in(column: string, values: string[]): {
            limit(
              count: number,
            ): PromiseLike<{ data: unknown[] | null; error: unknown }>;
          };
        };
      };
    };
  };
}

export async function withoutHeldGuardianContacts<
  S extends {
    id?: string | null;
    guardian_phone?: string | null;
    guardian_email?: string | null;
  },
>(db: HoldReader, tenantId: string, student: S): Promise<S> {
  if (!student.guardian_phone && !student.guardian_email) return student;
  const stripped = { ...student, guardian_phone: null, guardian_email: null };
  if (!student.id) return stripped;
  const { data, error } = await db
    .from("guardian_link_cases")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("learner_id", student.id)
    .in("state", ["held", "ended"])
    .limit(1);
  return error || data === null || data.length > 0 ? stripped : student;
}
