import { Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { invitationDeliveryBinding } from './invitation-capture-delivery.adapter';

const args = {
  invitationId: 'invitation-test',
  tenantId: 'tenant-test',
  contactEmail: '  Recipient@Example.org ',
  token: 'synthetic-invitation-token',
  expiresAt: new Date('2030-01-01T00:00:00Z'),
};

describe('INV-AUTHZ-044 invitation capture', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(process.cwd(), 'capture-test-'));
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await rm(dir, { recursive: true });
  });

  it.each([
    { NODE_ENV: 'production' },
    { NODE_ENV: 'staging' },
    {},
    { NODE_ENV: 'development', VERCEL: '1' },
    { NODE_ENV: 'test', VERCEL_ENV: 'preview' },
  ])(
    'INV-AUTHZ-044 invitation capture: restricted enabled refuses boot %j',
    (runtime) => {
      expect(() =>
        invitationDeliveryBinding({
          ...runtime,
          INVITATION_CAPTURE_ENABLED: 'true',
          INVITATION_CAPTURE_FILE: join(dir, 'capture.jsonl'),
        }),
      ).toThrow(
        'Invitation capture is forbidden in a release-restricted runtime',
      );
    },
  );

  it('INV-AUTHZ-044 invitation capture: restricted disabled refuses delivery', async () => {
    const binding = invitationDeliveryBinding({ NODE_ENV: 'production' });
    expect(await binding.deliver(args)).toBe('failed');
    // INV-SEC-219: the restricted binding is the marked in-app port and
    // nothing else (no capture-file or mail member).
    expect(Object.keys(binding).sort()).toEqual(['deliver', 'inApp']);
    expect(binding.inApp).toBe(true);
  });

  it.each(['development', 'test'])(
    'INV-AUTHZ-044 invitation capture: captures privately and appends in %s',
    async (NODE_ENV) => {
      const file = join(dir, 'capture.jsonl');
      const env = {
        NODE_ENV,
        INVITATION_CAPTURE_ENABLED: 'true',
        INVITATION_CAPTURE_FILE: file,
      };
      const binding = invitationDeliveryBinding(env);
      env.INVITATION_CAPTURE_FILE = join(dir, 'other.jsonl');
      expect(await binding.deliver(args)).toBe('sent');
      expect(await binding.deliver(args)).toBe('sent');
      const lines = (await readFile(file, 'utf8')).trim().split('\n');
      expect(lines).toHaveLength(2);
      expect(JSON.parse(lines[0])).toEqual({
        invitation_id: args.invitationId,
        tenant_id: args.tenantId,
        recipient_hash: createHash('sha256')
          .update('recipient@example.org')
          .digest('hex'),
        token: args.token,
        expires_at: args.expiresAt.toISOString(),
      });
      expect(lines[1]).toBe(lines[0]);
      expect((await stat(file)).mode & 0o777).toBe(0o600);
    },
  );

  it.each([undefined, '', 'relative.jsonl'])(
    'INV-AUTHZ-044 invitation capture: invalid path refuses delivery %s',
    async (file) => {
      expect(
        await invitationDeliveryBinding({
          NODE_ENV: 'development',
          INVITATION_CAPTURE_ENABLED: 'true',
          INVITATION_CAPTURE_FILE: file,
        }).deliver(args),
      ).toBe('failed');
    },
  );

  it('INV-AUTHZ-044 invitation capture: disabled and nonliteral enabled refuse delivery', async () => {
    for (const enabled of [undefined, 'false', 'TRUE']) {
      expect(
        await invitationDeliveryBinding({
          NODE_ENV: 'development',
          INVITATION_CAPTURE_ENABLED: enabled,
          INVITATION_CAPTURE_FILE: join(dir, 'capture.jsonl'),
        }).deliver(args),
      ).toBe('failed');
    }
  });

  it('INV-AUTHZ-044 invitation capture: tightens existing file permissions without truncation', async () => {
    const file = join(dir, 'capture.jsonl');
    await writeFile(file, 'existing\n', { mode: 0o644 });
    expect(
      await invitationDeliveryBinding({
        NODE_ENV: 'development',
        INVITATION_CAPTURE_ENABLED: 'true',
        INVITATION_CAPTURE_FILE: file,
      }).deliver(args),
    ).toBe('sent');
    expect((await readFile(file, 'utf8')).startsWith('existing\n')).toBe(true);
    expect((await stat(file)).mode & 0o777).toBe(0o600);
  });

  it('INV-AUTHZ-044 invitation capture: write failure refuses and no token reaches Nest Logger', async () => {
    const spies = (
      ['log', 'error', 'warn', 'debug', 'verbose', 'fatal'] as const
    ).flatMap((method) => [
      jest.spyOn(Logger, method),
      jest.spyOn(Logger.prototype, method),
    ]);
    for (const file of [
      join(dir, 'capture.jsonl'),
      join(dir, 'missing', 'capture.jsonl'),
      dir,
    ]) {
      const result = await invitationDeliveryBinding({
        NODE_ENV: 'development',
        INVITATION_CAPTURE_ENABLED: 'true',
        INVITATION_CAPTURE_FILE: file,
      }).deliver(args);
      expect(result).toBe(
        file === join(dir, 'capture.jsonl') ? 'sent' : 'failed',
      );
    }
    for (const spy of spies) {
      expect(JSON.stringify(spy.mock.calls)).not.toContain(args.token);
      expect(spy).not.toHaveBeenCalled();
    }
  });
});
