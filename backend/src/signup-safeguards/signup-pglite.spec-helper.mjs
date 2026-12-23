import { PGlite } from '@electric-sql/pglite';
import { createInterface } from 'node:readline';

// Memory-only SQL transport for the tests. No network, disk database or secrets.
const database = new PGlite();
/** The served runtime sends these statements through Prisma `$queryRaw`, which
 * cannot read a `void` column (INV-CONC-037), so this double refuses one too. */
const VOID_OID = 2278;
function readable(result) {
  if (result.fields.some((field) => field.dataTypeID === VOID_OID))
    throw new Error('Failed to deserialize column of type void');
  return result;
}
for await (const line of createInterface({ input: process.stdin })) {
  const request = JSON.parse(line);
  try {
    if (request.kind === 'close') {
      await database.close();
      process.stdout.write(
        JSON.stringify({ id: request.id, result: null }) + '\n',
      );
      break;
    }
    const result =
      request.kind === 'exec'
        ? await database.exec(request.text)
        : readable(
            await database.query(request.text, request.values, {
              paramTypes: request.paramTypes,
            }),
          );
    process.stdout.write(JSON.stringify({ id: request.id, result }) + '\n');
  } catch (error) {
    process.stdout.write(
      JSON.stringify({ id: request.id, error: error.message }) + '\n',
    );
  }
}
