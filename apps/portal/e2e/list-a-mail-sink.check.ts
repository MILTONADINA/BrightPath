import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { invitationLinkOf, recoveryLinkOf, sinkMessageIds, waitForNewMail } from './list-a-mail-sink.ts';

/**
 * The mail-sink reader behind list-a-recovery-acceptance.spec.ts, proven against a local stand-in for the
 * Mailpit HTTP API (no stack needed). Tokens are low-entropy placeholders.
 */
const RECOVERY_TOKEN = 'A'.repeat(43);
const INVITE_TOKEN = 'a'.repeat(64);
const MESSAGES = [
  { ID: 'old', Subject: 'Welcome', To: [{ Address: 'Person@Example.org' }] },
  { ID: 'other', Subject: 'Reset your password', To: [{ Address: 'someone.else@example.org' }] },
  { ID: 'new', Subject: 'Reset your password', To: [{ Address: 'person@example.org' }] },
];
const FULL: Record<string, { Subject: string; Text: string }> = {
  old: { Subject: 'Welcome', Text: 'hello' },
  other: { Subject: 'Reset your password', Text: 'nothing here' },
  new: { Subject: 'Reset your password', Text: `Open https://portal.example/auth/recovery#token=${RECOVERY_TOKEN} now` },
};

let server: Server;
let hidden = new Set<string>();

before(async () => {
  server = createServer((req, res) => {
    const path = req.url ?? '';
    res.setHeader('Content-Type', 'application/json');
    if (path === '/api/v1/messages') {
      res.end(JSON.stringify({ total: MESSAGES.length, messages: MESSAGES.filter((m) => !hidden.has(m.ID)) }));
    } else if (path.startsWith('/api/v1/message/') && FULL[path.split('/').pop() ?? '']) {
      res.end(JSON.stringify(FULL[path.split('/').pop() ?? '']));
    } else {
      res.statusCode = 404;
      res.end('{}');
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  process.env.BP_MAILPIT_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

describe('the local mail sink reader', () => {
  it('lists only the messages addressed to the address, case-insensitively', async () => {
    assert.deepEqual([...(await sinkMessageIds('PERSON@example.org'))].sort(), ['new', 'old']);
  });
  it('returns a message the journey has not already seen and ignores other recipients', async () => {
    hidden = new Set(['new']);
    const known = await sinkMessageIds('person@example.org');
    assert.deepEqual([...known], ['old']);
    hidden = new Set();
    const mail = await waitForNewMail('person@example.org', known, 5_000);
    assert.equal(mail.id, 'new');
    assert.match(mail.subject, /password/i);
    assert.equal(recoveryLinkOf(mail), `/auth/recovery#token=${RECOVERY_TOKEN}`);
  });
  it('times out without echoing the address or any body', async () => {
    const known = await sinkMessageIds('person@example.org');
    await assert.rejects(waitForNewMail('person@example.org', known.add('new'), 600), (error: Error) => {
      assert.doesNotMatch(error.message, /person@example\.org|token|AAAA/);
      return true;
    });
  });
});

describe('ceremony link extraction', () => {
  it('keeps the recovery link portal-relative with the token in the fragment', () => {
    assert.equal(
      recoveryLinkOf({ body: `https://elsewhere.example/auth/recovery#token=${RECOVERY_TOKEN}` }),
      `/auth/recovery#token=${RECOVERY_TOKEN}`,
    );
  });
  it('refuses a recovery token of the wrong length and a link without a token', () => {
    assert.throws(() => recoveryLinkOf({ body: `/auth/recovery#token=${'A'.repeat(42)}` }), /no recovery link/);
    assert.throws(() => recoveryLinkOf({ body: `/auth/recovery#token=${'A'.repeat(44)}` }), /no recovery link/);
    assert.throws(() => recoveryLinkOf({ body: 'no link' }), /no recovery link/);
  });
  it('extracts the account-setup invitation link with its purpose marker', () => {
    assert.equal(
      invitationLinkOf({ body: `https://elsewhere.example/accept#t=${INVITE_TOKEN}&purpose=setup` }),
      `/accept#t=${INVITE_TOKEN}&purpose=setup`,
    );
    assert.equal(invitationLinkOf({ body: `/accept#t=${INVITE_TOKEN}&amp;purpose=setup`.replace(/&amp;/g, '&') }), `/accept#t=${INVITE_TOKEN}&purpose=setup`);
  });
  it('refuses an invitation link that is not the setup form', () => {
    assert.throws(() => invitationLinkOf({ body: `/accept#t=${INVITE_TOKEN}` }), /no account-setup invitation link/);
    assert.throws(() => invitationLinkOf({ body: `/accept#t=${'a'.repeat(63)}&purpose=setup` }), /no account-setup invitation link/);
  });
});
