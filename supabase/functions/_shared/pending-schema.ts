/**
 * Fail-closed activation boundary for code deployed before its queued schema.
 *
 * The queued RPC invocation itself must remain inside this callback: a detached
 * probe can race deployment/schema-cache state and does not prove the actual
 * dependency was guarded.
 */
export class PendingSchemaUnavailableError extends Error {
  readonly code = "PENDING_SCHEMA_UNAVAILABLE";

  constructor(
    readonly feature: string,
    readonly migration: string,
    options?: { cause?: unknown },
  ) {
    super(
      `Required schema for ${feature} is unavailable: ${migration}`,
      options,
    );
    this.name = "PendingSchemaUnavailableError";
  }
}

type SchemaResult<T> = { data: T; error: unknown };

function errorField(error: unknown, field: string): string {
  if (!error || typeof error !== "object" || !(field in error)) return "";
  return String((error as Record<string, unknown>)[field] ?? "");
}

export function isMissingFunctionError(error: unknown): boolean {
  const code = errorField(error, "code");
  const message = error instanceof Error
    ? error.message
    : errorField(error, "message");
  const details = errorField(error, "details");
  const hint = errorField(error, "hint");
  const combined = `${message}\n${details}\n${hint}`;

  if (code === "42883") return true;
  if (/\b42883\b/.test(combined) && /\bfunction\b/i.test(combined)) return true;
  return code === "PGRST202" &&
    /(?:could not find|not found|does not exist).*\bfunction\b|\bfunction\b.*(?:could not find|not found|does not exist)/i
      .test(combined);
}

export function isPendingSchemaUnavailable(
  error: unknown,
): error is PendingSchemaUnavailableError {
  return error instanceof PendingSchemaUnavailableError;
}

export function pendingSchemaUnavailablePayload(
  error: PendingSchemaUnavailableError,
) {
  return {
    error: error.code,
    feature: error.feature,
    migration: error.migration,
  } as const;
}

export async function requireAppliedSchema<T>(
  feature: string,
  migration: string,
  invoke: () => PromiseLike<SchemaResult<T>>,
): Promise<T> {
  let result: SchemaResult<T>;
  try {
    result = await invoke();
  } catch (error) {
    if (isMissingFunctionError(error)) {
      throw new PendingSchemaUnavailableError(feature, migration, {
        cause: error,
      });
    }
    throw error;
  }

  if (result.error) {
    if (isMissingFunctionError(result.error)) {
      throw new PendingSchemaUnavailableError(feature, migration, {
        cause: result.error,
      });
    }
    throw result.error;
  }
  return result.data;
}
