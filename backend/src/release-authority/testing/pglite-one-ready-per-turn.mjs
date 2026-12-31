// TEST support, shared by the PGlite socket servers. PostgreSQL answers a
// refused extended-protocol statement with the error and one ReadyForQuery, at
// Sync. PGlite adds one straight after the error, which the driver takes as its
// turn: the next query then fails on a stray reply and drops the connection (a
// route under test answers 500). Only Sync and a simple query may end a turn.
import { Buffer } from 'node:buffer';

const ENDS_A_TURN = new Set(['S', 'Q'].map((type) => type.charCodeAt(0)));
const READY = 'Z'.charCodeAt(0);

export function oneReadyPerTurn(db) {
  const raw = db.execProtocolRawStream.bind(db);
  db.execProtocolRawStream = async (message, { onRawData, ...options }) => {
    // The start-up packet has no type byte and begins with a zero length byte.
    if (message[0] === 0 || ENDS_A_TURN.has(message[0]))
      return raw(message, { ...options, onRawData });
    const chunks = [];
    await raw(message, {
      ...options,
      onRawData: (chunk) => chunks.push(Buffer.from(chunk)),
    });
    const answer = Buffer.concat(chunks);
    const kept = [];
    for (let at = 0; at < answer.length; ) {
      const end = at + 1 + answer.readInt32BE(at + 1);
      if (answer[at] !== READY) kept.push(answer.subarray(at, end));
      at = end;
    }
    if (kept.length > 0) onRawData(Buffer.concat(kept));
  };
}
