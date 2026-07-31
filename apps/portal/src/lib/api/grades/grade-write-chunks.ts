export const MAX_GRADE_WRITE_ROWS = 100;

export class GradeWriteBatchError extends Error {
  readonly committedRows: number;
  readonly totalRows: number;
  readonly cause: unknown;

  constructor(committedRows: number, totalRows: number, cause: unknown) {
    const progress =
      committedRows > 0
        ? `${committedRows} of ${totalRows} rows were saved; those rows are already committed`
        : `no rows were saved out of ${totalRows}`;
    super(`Grade write failed: ${progress}.`);
    this.name = 'GradeWriteBatchError';
    this.committedRows = committedRows;
    this.totalRows = totalRows;
    this.cause = cause;
  }
}

/**
 * The grade APIs commit each request atomically, but cannot make multiple
 * requests one transaction. Run chunks sequentially so a failure has an exact
 * committed prefix that callers can report or safely retry via the upsert APIs.
 */
export async function writeGradeRowsInChunks<Row, Response>(
  rows: readonly Row[],
  writeChunk: (chunk: Row[]) => Promise<Response>,
  countCommitted: (response: Response, chunk: readonly Row[]) => number
): Promise<Response[]> {
  // Keep the pre-chunking empty-input behavior: the endpoint remains
  // authoritative about whether an empty batch is valid.
  const chunks: Row[][] = rows.length
    ? Array.from(
        { length: Math.ceil(rows.length / MAX_GRADE_WRITE_ROWS) },
        (_, index) =>
          rows.slice(
            index * MAX_GRADE_WRITE_ROWS,
            (index + 1) * MAX_GRADE_WRITE_ROWS
          )
      )
    : [[]];
  const responses: Response[] = [];
  let committedRows = 0;

  for (const chunk of chunks) {
    try {
      const response = await writeChunk(chunk);
      committedRows += countCommitted(response, chunk);
      responses.push(response);
    } catch (cause) {
      throw new GradeWriteBatchError(committedRows, rows.length, cause);
    }
  }

  return responses;
}
