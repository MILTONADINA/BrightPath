import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  PUBLIC_OPERATION,
  TENANT_OPERATION,
} from '../../test/support/release-authority-fixture';
import { ReleaseDiscoveryQueryDto } from './dto/release-discovery.dto';
import {
  ReleaseDiscoveryService,
  decodeDiscoveryCursor,
  encodeDiscoveryCursor,
} from './release-discovery.service';
import type { ReleaseEnvelopeService } from './release-envelope.service';
import type { ReleaseDecision } from './release-envelope.types';
import { double } from '../../test/support/test-double';

/** INV-AUTHZ-033: discovery projects exactly the admitted, current profile. */
describe('ReleaseDiscoveryService (INV-AUTHZ-033)', () => {
  const originalEnvironment = { ...process.env };
  const schedule = 'cron.internal.cron.event-feed-retention';
  const enabled = [schedule, PUBLIC_OPERATION, TENANT_OPERATION].sort();
  const admission: ReleaseDecision = {
    admitted: true,
    operationId: 'http.ReleaseDiscoveryController.discover',
    manifestDigest: `sha256:${'a'.repeat(64)}`,
    generation: 9,
  };
  let admittedOperations: jest.Mock;
  let service: ReleaseDiscoveryService;
  const query = (patch: Partial<ReleaseDiscoveryQueryDto> = {}) =>
    Object.assign(new ReleaseDiscoveryQueryDto(), patch);

  beforeEach(() => {
    process.env = { ...originalEnvironment };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    process.env.NODE_ENV = 'test';
    admittedOperations = jest.fn().mockResolvedValue(enabled);
    service = new ReleaseDiscoveryService(
      double<ReleaseEnvelopeService>({
        admittedOperations,
      }),
    );
  });
  afterAll(() => {
    process.env = originalEnvironment;
  });

  it('answers NO_PROFILE_SELECTED with no list in an unrestricted runtime', async () => {
    await expect(service.discover(query(), undefined)).resolves.toEqual({
      success: true,
      data: {
        state: 'NO_PROFILE_SELECTED',
        authority: 'UX_HINT_ONLY',
        manifestDigest: null,
        generation: null,
        operations: null,
      },
      meta: { limit: 100, hasMore: false, nextCursor: null },
    });
    expect(admittedOperations).not.toHaveBeenCalled();
  });

  it.each([
    ['production NODE_ENV', { NODE_ENV: 'production' }],
    ['a Vercel runtime', { VERCEL: '1' }],
    ['a Vercel preview', { VERCEL_ENV: 'preview' }],
  ])('never answers unadmitted in %s', async (_label, environment) => {
    Object.assign(process.env, environment);
    await expect(service.discover(query(), undefined)).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('lists exactly the admitted manifest, rechecked at its generation', async () => {
    const response = await service.discover(query(), admission);
    expect(admittedOperations).toHaveBeenCalledWith(admission);
    expect(response.data).toEqual({
      state: 'PROFILE_SELECTED',
      authority: 'UX_HINT_ONLY',
      manifestDigest: admission.manifestDigest,
      generation: 9,
      operations: [
        { catalogueOperationId: enabled[0], kind: 'SCHEDULE' },
        { catalogueOperationId: enabled[1], kind: 'HTTP_ROUTE' },
        { catalogueOperationId: enabled[2], kind: 'HTTP_ROUTE' },
      ],
    });
    expect(response.meta).toEqual({
      limit: 100,
      hasMore: false,
      nextCursor: null,
    });
  });

  it('pages in identifier order and resumes after the cursor', async () => {
    const first = await service.discover(query({ limit: 2 }), admission);
    expect(first.data.operations?.map((op) => op.catalogueOperationId)).toEqual(
      enabled.slice(0, 2),
    );
    expect(first.meta).toEqual({
      limit: 2,
      hasMore: true,
      nextCursor: encodeDiscoveryCursor(enabled[1]),
    });
    const second = await service.discover(
      query({ limit: 2, cursor: first.meta.nextCursor as string }),
      admission,
    );
    expect(
      second.data.operations?.map((op) => op.catalogueOperationId),
    ).toEqual([enabled[2]]);
    expect(second.meta.hasMore).toBe(false);
  });

  it('refuses when the admitted manifest or generation is no longer current', async () => {
    admittedOperations.mockResolvedValue(null);
    await expect(service.discover(query(), admission)).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it.each([
    [
      'a non-catalogue identifier',
      Buffer.from('../etc/passwd').toString('base64url'),
    ],
    ['an Edge identifier', encodeDiscoveryCursor('edge.health')],
    ['a non-canonical encoding', `${encodeDiscoveryCursor(PUBLIC_OPERATION)}A`],
  ])('rejects a cursor holding %s', async (_label, cursor) => {
    await expect(
      service.discover(query({ cursor }), admission),
    ).rejects.toThrow(BadRequestException);
  });

  it('round-trips a valid cursor', () => {
    expect(decodeDiscoveryCursor(encodeDiscoveryCursor(PUBLIC_OPERATION))).toBe(
      PUBLIC_OPERATION,
    );
  });
});
