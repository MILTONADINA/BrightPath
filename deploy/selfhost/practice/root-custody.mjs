// Practice-only local signer. Keep its private socket off Docker Desktop host shares.
// Keys never cross the socket: only exact public signed documents are returned.
import { createServer, createConnection } from 'node:net';
import { chmodSync, lstatSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function privateDirectory(directory) {
  const info = lstatSync(directory);
  if (!info.isDirectory() || (info.mode & 0o777) !== 0o700 || info.uid !== process.getuid())
    throw new Error('PRACTICE_SIGNER_DIRECTORY_REFUSED');
}

export function serveRoot(root, built, directory) {
  if ((statSync(root).mode & 0o077) !== 0) throw new Error('PRACTICE_ROOT_PERMISSIONS_REFUSED');
  mkdirSync(directory, { mode: 0o700 });
  privateDirectory(directory);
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
  const path = join(directory, 'signer.sock');
  const mask = process.umask(0o177);
  try {
    server.listen(path, () => {
      chmodSync(path, 0o600);
      const info = lstatSync(path);
      if (!info.isSocket() || (info.mode & 0o777) !== 0o600 || info.uid !== process.getuid()) {
        server.close();
        server.emit('error', new Error('PRACTICE_SIGNER_SOCKET_MODE_REFUSED'));
        return;
      }
      console.log('PRACTICE_ROOT_SIGNER_READY private_material=memory_only socket_mode=0600');
    });
  } finally { process.umask(mask); }
  return server;
}

export function requestSchool(directory, tenant, school) {
  privateDirectory(directory);
  const info = lstatSync(join(directory, 'signer.sock'));
  if (!info.isSocket() || (info.mode & 0o777) !== 0o600 || info.uid !== process.getuid())
    throw new Error('PRACTICE_SIGNER_SOCKET_MODE_REFUSED');
  return new Promise((resolve, reject) => {
    const socket = createConnection(join(directory, 'signer.sock'));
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
