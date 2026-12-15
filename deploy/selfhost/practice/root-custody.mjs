// Practice-only local signer. Its private socket lives in the root's 0700 directory.
// Keys never cross the socket: only exact public signed documents are returned.
import { createServer, createConnection } from 'node:net';
import { chmodSync, statSync } from 'node:fs';
import { join } from 'node:path';

export function serveRoot(root, built) {
  if ((statSync(root).mode & 0o077) !== 0) throw new Error('PRACTICE_ROOT_PERMISSIONS_REFUSED');
  const server = createServer(socket => {
    let raw = '';
    socket.setTimeout(5000, () => socket.destroy());
    socket.on('error', () => {});
    socket.on('data', chunk => {
      raw += chunk;
      if (raw.length > 1024) return socket.destroy();
      if (!raw.endsWith('\n')) return;
      try {
        const input = JSON.parse(raw);
        if (Object.keys(input).sort().join() !== 'school,tenant') throw new Error('refused');
        socket.end(JSON.stringify(built.school(input.tenant, input.school)));
      } catch { socket.end(JSON.stringify({ error: 'PRACTICE_SCHOOL_SIGNING_REFUSED' })); }
    });
  });
  server.listen(join(root, 'signer.sock'), () => {
    chmodSync(join(root, 'signer.sock'), 0o600);
    console.log('PRACTICE_ROOT_SIGNER_READY private_material=memory_only');
  });
  return server;
}

export function requestSchool(root, tenant, school) {
  return new Promise((resolve, reject) => {
    const socket = createConnection(join(root, 'signer.sock'));
    let raw = '';
    socket.setTimeout(5000, () => socket.destroy(new Error('PRACTICE_ROOT_SIGNER_TIMEOUT')));
    socket.on('connect', () => socket.write(`${JSON.stringify({ tenant, school })}\n`));
    socket.on('data', chunk => { raw += chunk; });
    socket.on('error', () => reject(new Error('PRACTICE_ROOT_SIGNER_UNAVAILABLE')));
    socket.on('end', () => {
      try {
        const files = JSON.parse(raw);
        if (files.error) throw new Error(files.error);
        resolve(files);
      } catch { reject(new Error('PRACTICE_SCHOOL_SIGNING_REFUSED')); }
    });
  });
}
