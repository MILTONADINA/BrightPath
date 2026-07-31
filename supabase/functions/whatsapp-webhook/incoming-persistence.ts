export interface PersistenceError {
  code?: string;
  message?: string;
}

export type LookupDisposition = "insert" | "replay" | "retry";
export type InsertDisposition = "stored" | "replay" | "retry";

export function classifyInboundLookup(result: {
  data: { id?: string } | null;
  error: PersistenceError | null;
}): LookupDisposition {
  if (result.error) return "retry";
  return result.data ? "replay" : "insert";
}

export function classifyInboundInsert(
  error: PersistenceError | null,
): InsertDisposition {
  if (!error) return "stored";
  return error.code === "23505" ? "replay" : "retry";
}
