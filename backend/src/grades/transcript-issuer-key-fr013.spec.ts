import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { generateKeyPairSync, randomUUID } from 'crypto';
import { TranscriptIssuerKeyService } from './transcript-issuer-key.service';
import { TranscriptIssuerKeyController } from './transcript-issuer-key.controller';
import {
  RegisterIssuerKeyDto,
  RevokeIssuerKeyDto,
} from './dto/transcript-issuer-key.dto';

/**
 * FR-013 (BP-BLUEPRINT-0585-001): issuer keys are managed as versioned public key material
 * with a custody reference. Rotation supersedes the prior version, revocation stops
 * issuance, and no private key is accepted or stored. Exercised through the service and
 * the controller against an in-memory store that enforces the migration's unique keys.
 */

const TENANT = 'tenant-A';
const OTHER_TENANT = 'tenant-B';
const USER = 'principal-1';
const ISSUER = 'univ-issuer-01';
const REGISTER_INTENT = '6f708192-a3b4-4c5d-8e6f-708192a3b405';
const ROTATE_INTENT = '708192a3-b4c5-4d6e-8f70-8192a3b4c516';
const REVOKE_INTENT = '8192a3b4-c5d6-4e7f-8091-a3b4c5d6e727';
const CUSTODY = 'transcript.issuer.v1';

const edPem = () =>
  generateKeyPairSync('ed25519').publicKey.export({
    type: 'spki',
    format: 'pem',
  }) as string;

type Row = Record<string, any>;

function p2002() {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) =>
    value === undefined ? true : row[key] === value,
  );
}

function pick(rows: Row[], where: Row, orderBy?: Row) {
  let found = rows.filter((row) => matches(row, where));
  if (orderBy) {
    const [field, dir] = Object.entries(orderBy)[0];
    found = [...found].sort((a, b) =>
      dir === 'desc' ? b[field] - a[field] : a[field] - b[field],
    );
  }
  return found;
}

/** In-memory stand-in for the two key tables with the migration's unique constraints. */
function fakePrisma() {
  const keys: Row[] = [];
  const events: Row[] = [];
  const table = (rows: Row[], uniques: ((r: Row, d: Row) => boolean)[]) => ({
    findFirst: jest.fn(
      async ({ where, orderBy }) => pick(rows, where, orderBy)[0] ?? null,
    ),
    findMany: jest.fn(async ({ where, orderBy, take }) => {
      const found = pick(rows, where, orderBy);
      return take ? found.slice(0, take) : found;
    }),
    create: jest.fn(async ({ data }) => {
      if (uniques.some((check) => rows.some((r) => check(r, data))))
        throw p2002();
      const row = { id: randomUUID(), created_at: new Date(), ...data };
      rows.push(row);
      return row;
    }),
  });
  const client: Row = {
    transcript_issuer_keys: table(keys, [
      (r, d) =>
        r.tenant_id === d.tenant_id &&
        r.issuer_id === d.issuer_id &&
        r.key_version === d.key_version,
      (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
    ]),
    transcript_issuer_key_events: table(events, [
      (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
    ]),
  };
  client.$transaction = jest.fn(async (fn: (tx: Row) => unknown) => fn(client));
  return { client, keys, events };
}

function build() {
  const db = fakePrisma();
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new TranscriptIssuerKeyService(
    db.client as never,
    audit as never,
  );
  const controller = new TranscriptIssuerKeyController(service);
  const req = { user: { sub: USER, tenant_id: TENANT } } as never;
  return { db, audit, service, controller, req };
}

const register = (intent: string, pem: string, custody = CUSTODY) =>
  ({
    intent_id: intent,
    issuer_id: ISSUER,
    public_key_pem: pem,
    custody_ref: custody,
  }) as RegisterIssuerKeyDto;

describe('FR-013 (BP-BLUEPRINT-0585-001) issuer key custody', () => {
  it('registers version 1 with public material and a custody reference only, and audits it', async () => {
    const { db, audit, controller, req } = build();
    const pem = edPem();
    const row = await controller.register(register(REGISTER_INTENT, pem), req);
    expect(row).toMatchObject({
      key_version: 1,
      algorithm: 'ed25519',
      custody_ref: CUSTODY,
    });
    expect(db.keys[0].public_key_pem).toBe(pem);
    expect(Object.keys(row)).not.toContain('private_key');
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT, action: 'CREATE' }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('rotation registers version 2 and supersedes version 1 with an append-only event', async () => {
    const { service, db, controller, req } = build();
    await controller.register(register(REGISTER_INTENT, edPem()), req);
    const second = await service.register(
      TENANT,
      USER,
      register(ROTATE_INTENT, edPem()),
    );
    expect(second.key_version).toBe(2);
    expect(db.events).toEqual([
      expect.objectContaining({
        key_version: 1,
        event_kind: 'superseded',
        superseded_by_version: 2,
      }),
    ]);
    const states = await service.listKeys(TENANT, ISSUER);
    expect(states.map((k) => [k.key_version, k.state])).toEqual([
      [2, 'active'],
      [1, 'superseded'],
    ]);
    expect(states[0]).not.toHaveProperty('custody_ref');
  });

  it('refuses a private key or a non-Ed25519 public key with a coded 422', async () => {
    const { service } = build();
    const rsa = generateKeyPairSync('rsa', {
      modulusLength: 2048,
    }).publicKey.export({
      type: 'spki',
      format: 'pem',
    }) as string;
    await expect(
      service.register(TENANT, USER, register(REGISTER_INTENT, rsa)),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.KEY.ALGORITHM_UNSUPPORTED' },
    });
    await expect(
      service.register(TENANT, USER, register(ROTATE_INTENT, 'not a key')),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('rejects a private key PEM at the DTO boundary, so it cannot be sent to the service', async () => {
    const priv = generateKeyPairSync('ed25519').privateKey.export({
      type: 'pkcs8',
      format: 'pem',
    }) as string;
    const dto = plainToInstance(
      RegisterIssuerKeyDto,
      register(REGISTER_INTENT, priv),
    );
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('public_key_pem');
  });

  it('revoking the latest version stops signing with a coded 409 and a second revoke conflicts', async () => {
    const { service, controller, req } = build();
    await controller.register(register(REGISTER_INTENT, edPem()), req);
    await expect(
      service.activeSigningKey(TENANT, ISSUER),
    ).resolves.toMatchObject({ key_version: 1 });
    const revoke = {
      intent_id: REVOKE_INTENT,
      reason: 'key compromise suspected',
    } as RevokeIssuerKeyDto;
    await controller.revoke(ISSUER, 1, revoke, req);
    await expect(
      service.activeSigningKey(TENANT, ISSUER),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.KEY.REVOKED' },
    });
    await expect(
      service.revoke(TENANT, USER, ISSUER, 1, {
        ...revoke,
        intent_id: randomUUID(),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    const [state] = await service.listKeys(TENANT, ISSUER);
    expect(state.state).toBe('revoked');
  });

  it('a revoked older version does not block a newly registered active version', async () => {
    const { service, controller, req } = build();
    await controller.register(register(REGISTER_INTENT, edPem()), req);
    await controller.revoke(
      ISSUER,
      1,
      {
        intent_id: REVOKE_INTENT,
        reason: 'retired early',
      } as RevokeIssuerKeyDto,
      req,
    );
    await service.register(TENANT, USER, register(ROTATE_INTENT, edPem()));
    await expect(
      service.activeSigningKey(TENANT, ISSUER),
    ).resolves.toMatchObject({ key_version: 2 });
  });

  it('replays the same intent idempotently and conflicts when the payload differs', async () => {
    const { service, db, req, controller } = build();
    const pem = edPem();
    const first = await controller.register(
      register(REGISTER_INTENT, pem),
      req,
    );
    const replay = await controller.register(
      register(REGISTER_INTENT, pem),
      req,
    );
    expect(replay.id).toBe(first.id);
    expect(db.keys).toHaveLength(1);
    await expect(
      service.register(TENANT, USER, register(REGISTER_INTENT, edPem())),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('is tenant-scoped: another tenant sees no keys and cannot sign with this issuer', async () => {
    const { service, controller, req } = build();
    await controller.register(register(REGISTER_INTENT, edPem()), req);
    await expect(service.listKeys(OTHER_TENANT, ISSUER)).resolves.toEqual([]);
    await expect(
      service.activeSigningKey(OTHER_TENANT, ISSUER),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.KEY.UNKNOWN' },
    });
  });

  it('validates the revoke DTO and the custody reference shape', async () => {
    const bad = plainToInstance(RegisterIssuerKeyDto, {
      ...register(REGISTER_INTENT, edPem(), 'Bad Custody With Spaces'),
    });
    expect((await validate(bad)).map((e) => e.property)).toContain(
      'custody_ref',
    );
    const revoke = plainToInstance(RevokeIssuerKeyDto, {
      intent_id: 'not-a-uuid',
      reason: '',
    });
    expect((await validate(revoke)).map((e) => e.property).sort()).toEqual([
      'intent_id',
      'reason',
    ]);
  });
});
