export interface ImportCompletionFailure {
  ok: false;
  status: 503;
  body: {
    error: string;
    code: "IMPORT_OUTCOME_IN_DOUBT";
    result: unknown;
  };
}

export function importCompletionFailure(
  result: unknown,
): ImportCompletionFailure {
  return {
    ok: false,
    status: 503,
    body: {
      error:
        "Import effects may have committed but completion could not be recorded",
      code: "IMPORT_OUTCOME_IN_DOUBT",
      result,
    },
  };
}
