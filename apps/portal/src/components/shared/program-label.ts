import type { Program } from "@/types/database";

/** Display name of a program relation that may carry `name` or `program_name`. */
export function programLabel(program?: Partial<Program> | { name: string } | null): string | undefined {
  if (!program) return undefined;
  if ("name" in program) return program.name;
  return program.program_name ?? undefined;
}
