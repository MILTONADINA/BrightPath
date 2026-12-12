// Spec clause: INV-SEC-098 (every outbound call site is the egress guard, a reviewed allowlist
// entry, or a guarded consumer with zero raw sites). The census reads backend/src AND
// supabase/functions, so it runs at repo level, not as a backend jest spec: the canonical
// backend verification mount carries only backend/ (INV-VERIFY-097).
//   node --test scripts/egress-census.test.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  ALLOWLIST,
  GUARD_SYMBOL,
  GUARDED_CONSUMERS,
  REPO_ROOT,
  isSiteLine,
  readRepoFile,
  scanOutboundSites,
} from './lib/outbound-site-census.mjs';

export {
  ALLOWLIST,
  GUARDED_CONSUMERS,
  REPO_ROOT,
  isSiteLine,
  readRepoFile,
  scanOutboundSites,
} from './lib/outbound-site-census.mjs';

const found = scanOutboundSites();

describe('INV-SEC-098 outbound call-site census', () => {
  it('every outbound call site is in the guard or on the reviewed allowlist', () => {
    assert.ok(found.size > 0, 'the scanner found no outbound site at all');
    const unreviewed = [...found.keys()].filter((f) => !(f in ALLOWLIST));
    assert.deepEqual(unreviewed, []);
  });

  it('no allowlisted file gained a site (the count is pinned per file)', () => {
    const drift = Object.entries(ALLOWLIST)
      .filter(([f, entry]) => (found.get(f) ?? 0) !== entry.sites)
      .map(([f, entry]) => `${f}: reviewed ${entry.sites}, found ${found.get(f) ?? 0}`);
    assert.deepEqual(drift, []);
  });

  it('every allowlist entry exists and carries a real reason', () => {
    const entries = Object.entries(ALLOWLIST);
    assert.ok(entries.length > 0, 'the allowlist is empty');
    for (const [file, entry] of entries) {
      assert.ok(existsSync(join(REPO_ROOT, file)), `${file} does not exist`);
      assert.ok(entry.reason.trim().length >= 20, `${file}: reason shorter than 20 characters`);
    }
  });

  it('a mixed entry actually references the guard', () => {
    const mixed = Object.entries(ALLOWLIST).filter(([, entry]) => entry.kind === 'mixed');
    assert.ok(mixed.length > 0, 'no mixed entry: this case would prove nothing');
    for (const [file] of mixed) {
      assert.ok(GUARD_SYMBOL.test(readRepoFile(file)), `${file} does not reference the guard`);
    }
  });

  it('tenant-influenced consumers reach the network only through the guard', () => {
    assert.ok(GUARDED_CONSUMERS.length > 0, 'no guarded consumer is listed');
    for (const file of GUARDED_CONSUMERS) {
      assert.equal(found.has(file), false, `${file} holds a raw outbound site`);
      assert.ok(GUARD_SYMBOL.test(readRepoFile(file)), `${file} does not reference the guard`);
    }
  });

  it('the scanner recognises each call-site shape (so a new shape cannot hide)', () => {
    const shapes = [
      "const r = await fetch(url, { method: 'GET' });",
      'return globalThis.fetch(url, init);',
      'fetcher: candidate.fetcher ?? fetch,',
      "import axios from 'axios';",
      'await axios.post(url, body);',
      'await axios.get<Token>(url, config);',
      'firstValueFrom(http.post<Token>(url, body, config));',
      'this.httpService.get(url)',
      'await providerAxios.get(url, config);',
      'await providerAxios.post(url, body, config);',
      'await providerHttp.get<{ access_token?: string }>(http, url, config);',
      'await providerHttp.post(http, url, body, config);',
      "import { providerAxios } from '../common/provider-http-deadline.helper';",
      "import { request } from 'node:https';",
      "import { connect } from 'node:net';",
      'nodemailer.createTransport({ host })',
      'import Stripe from "npm:stripe@14.10.0";',
      'const ws = new WebSocket(url);',
    ];
    for (const line of shapes) assert.deepEqual([line, isSiteLine(line)], [line, true]);
    const benign = [
      "import { isIP } from 'node:net';",
      "import type Anthropic from '@anthropic-ai/sdk';",
      '// await fetch(url) is only a comment',
      ' * fetch(cursor, take) documents a callback',
      'obj.prefetch(x)',
    ];
    for (const line of benign) assert.deepEqual([line, isSiteLine(line)], [line, false]);
  });

  it('retains per-file detection for every wrapped caller and reviews the shared transport', () => {
    const wrapper = 'backend/src/common/provider-http-deadline.helper.ts';
    assert.ok(
      ALLOWLIST[wrapper]?.reason.length >= 20,
      'shared transport must carry a reviewed reason'
    );
    const callers = Object.keys(ALLOWLIST).filter((file) =>
      /\bprovider(?:Axios|Http)\.(?:get|post)\b/.test(readRepoFile(file))
    );
    assert.ok(callers.length >= 8, 'wrapped callers disappeared from the inventory');
    for (const file of callers) {
      const source = readRepoFile(file);
      const count = source.split('\n').filter(isSiteLine).length;
      assert.equal(count, ALLOWLIST[file].sites, `${file}: wrapped caller drift`);
      for (const call of [
        'providerAxios.get(url, config);',
        'providerHttp.post(http, url, body, config);',
      ]) {
        assert.equal(
          `${source}\n${call}`.split('\n').filter(isSiteLine).length,
          count + 1,
          `${file}: new wrapped call hidden`
        );
      }
    }
  });
});
