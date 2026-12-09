#!/usr/bin/env node
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { bucketMatches, planBuckets, readBucketCatalogue } from './file-bucket-plan.mjs';

export function storageEndpoint(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('STORAGE_URL must be an absolute Storage API endpoint');
  }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'STORAGE_URL requires HTTPS (HTTP allowed only on loopback), without credentials or query'
    );
  }
  url.pathname = url.pathname.replace(/\/$/, '') + '/';
  return url;
}

// Never log provider bodies, URLs, signed capabilities, headers or raw exceptions.
function dataPreflightFailure(detail) {
  return new Error(
    `${detail}; Storage data preflight failed (file backend requires extended attributes); set STORAGE_DATA_VOLUME=storage-data and recreate storage with the same Compose project; check provider health if using s3`
  );
}

export async function bootstrapFileBuckets({
  endpoint,
  credential,
  catalogue = readBucketCatalogue(),
  fetchImpl = fetch,
  log = console.log,
}) {
  const base = storageEndpoint(endpoint);
  if (typeof credential !== 'string' || !credential.trim())
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required');
  const auth = { Authorization: `Bearer ${credential}`, apikey: credential };
  async function request(path, { method = 'GET', body, headers = {}, authenticated = true } = {}) {
    try {
      return await fetchImpl(new URL(path, base), {
        method,
        body,
        headers: { ...(authenticated ? auth : {}), ...headers },
        redirect: 'error',
        signal: AbortSignal.timeout(120000),
      });
    } catch {
      throw new Error(
        'Storage request failed (network, timeout or redirect); provider details withheld'
      );
    }
  }
  async function jsonRequest(path, method, body) {
    const response = await request(path, {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: { 'Content-Type': 'application/json' },
    });
    if (!response.ok) throw new Error(`Storage metadata request refused: HTTP ${response.status}`);
    try {
      return await response.json();
    } catch {
      throw new Error('Invalid Storage metadata response');
    }
  }
  const missing = planBuckets(catalogue, await jsonRequest('bucket'));
  for (const bucket of missing) await jsonRequest('bucket', 'POST', bucket);
  for (const bucket of catalogue) {
    const observed = await jsonRequest(`bucket/${bucket.id}`);
    if (!bucketMatches(bucket, observed))
      throw new Error(`Bucket read-back mismatch: ${bucket.id}`);
    log(
      `PASS bucket ${bucket.id}: private limit=${bucket.file_size_limit} mimeTypes=${bucket.allowed_mime_types.length}`
    );
  }
  // Catch a public/unknown bucket or a missing bucket after provisioning too.
  if (planBuckets(catalogue, await jsonRequest('bucket')).length)
    throw new Error('Bucket missing after provisioning');

  for (const bucket of catalogue) {
    const prefix = `bootstrap-probe/${randomUUID()}`;
    const paths = ['control', 'mime', 'oversize'].map((name) => `${prefix}/${name}`);
    const mime = bucket.allowed_mime_types[0];
    async function absent(path) {
      const response = await request(`object/authenticated/${bucket.id}/${path}`);
      let error;
      try {
        error = await response.json();
      } catch {
        throw new Error(`Probe absence was not proved: ${bucket.id}`);
      }
      if (
        ![400, 404].includes(response.status) ||
        !/not.found|not.exist|NoSuchKey/i.test(`${error.error ?? ''} ${error.message ?? ''}`)
      )
        throw new Error(`Rejected probe object exists or cannot be checked: ${bucket.id}`);
    }
    async function rejectedUpload(path, contentType, bytes, kind) {
      const capability = await jsonRequest(`object/upload/sign/${bucket.id}/${path}`, 'POST', {});
      let signed;
      try {
        if (typeof capability.url !== 'string') throw new Error('Missing capability URL');
        // Storage returns /object/... relative to the Storage API, not the
        // site's root. Preserve /storage/v1 on hosted/gateway endpoints.
        const relative = capability.url.startsWith('/object/')
          ? capability.url.slice(1)
          : capability.url;
        signed = new URL(relative, base);
      } catch {
        throw new Error('Invalid signed upload response');
      }
      const expected = new URL(`object/upload/sign/${bucket.id}/${path}`, base);
      if (
        signed.origin !== base.origin ||
        signed.pathname !== expected.pathname ||
        signed.username ||
        signed.password ||
        !signed.searchParams.get('token')
      )
        throw new Error('Unsafe signed upload response');
      const response = await request(signed.href, {
        method: 'PUT',
        authenticated: false,
        body: bytes,
        headers: { 'Content-Type': contentType },
      });
      let error;
      try {
        error = await response.json();
      } catch {
        throw new Error('Probe refusal was not a Storage error');
      }
      const detail = `${error.error ?? ''} ${error.message ?? ''}`;
      const refused =
        kind === 'mime' ? /mime|content.?type/i.test(detail) : /size|large|limit/i.test(detail);
      if (response.ok || ![400, 413, 415, 422].includes(response.status) || !refused)
        throw new Error(
          `Provider did not prove ${kind} refusal: ${bucket.id} HTTP ${response.status}`
        );
      await absent(path);
      log(
        `PASS probe ${bucket.id}: ${kind} refused HTTP ${response.status}${kind === 'oversize' ? ` bytes=${bytes.length}` : ''}`
      );
    }
    try {
      const uploaded = await request(`object/${bucket.id}/${paths[0]}`, {
        method: 'POST',
        body: Buffer.from([42]),
        headers: { 'Content-Type': mime, 'x-upsert': 'false' },
      });
      await uploaded.arrayBuffer();
      if (!uploaded.ok)
        throw dataPreflightFailure(`Control upload failed: ${bucket.id} HTTP ${uploaded.status}`);
      const control = await request(`object/authenticated/${bucket.id}/${paths[0]}`);
      if (!control.ok || !Buffer.from(await control.arrayBuffer()).equals(Buffer.from([42])))
        throw dataPreflightFailure(
          `Control read failed: ${bucket.id} HTTP ${control.status} or byte mismatch`
        );
      log(
        `PASS preflight ${bucket.id}: control upload/read (file backend requires extended attributes)`
      );
      const publicRead = await request(`object/public/${bucket.id}/${paths[0]}`, {
        authenticated: false,
      });
      await publicRead.arrayBuffer();
      if (![400, 403, 404].includes(publicRead.status))
        throw new Error(`Public read not proven refused: ${bucket.id} HTTP ${publicRead.status}`);
      log(`PASS probe ${bucket.id}: existing-object public read refused HTTP ${publicRead.status}`);
      await rejectedUpload(
        paths[1],
        'application/x-brightpath-bootstrap-denied',
        Buffer.from([42]),
        'mime'
      );
      await rejectedUpload(paths[2], mime, Buffer.alloc(bucket.file_size_limit + 1), 'oversize');
    } finally {
      await jsonRequest(`object/${bucket.id}`, 'DELETE', { prefixes: paths });
      for (const path of paths) await absent(path);
      log(`PASS cleanup ${bucket.id}: probe objects absent`);
    }
  }
  log(
    `PASS bootstrap: buckets=${catalogue.length} created=${missing.length} probes=${catalogue.length * 3}`
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  bootstrapFileBuckets({
    endpoint: process.env.STORAGE_URL,
    credential: process.env.SUPABASE_SERVICE_ROLE_KEY,
  }).catch((error) => {
    // All errors emitted above have fixed, credential-free messages; do not print stacks.
    console.error(`FAIL bootstrap: ${error.message}`);
    process.exitCode = 1;
  });
}
