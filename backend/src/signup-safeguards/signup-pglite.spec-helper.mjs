import { PGlite } from '@electric-sql/pglite';
import { createInterface } from 'node:readline';

// Memory-only SQL transport for the tests. No network, disk database or secrets.
const database = new PGlite();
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
        : await database.query(request.text, request.values);
    process.stdout.write(JSON.stringify({ id: request.id, result }) + '\n');
  } catch (error) {
    process.stdout.write(
      JSON.stringify({ id: request.id, error: error.message }) + '\n',
    );
  }
}
