import { ExecutionContext, ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { Reflector } from '@nestjs/core';
import { ReleaseAdmissionGuard } from './release-admission.guard';
import {
  RELEASE_EVIDENCE_READER,
  RELEASE_JOURNEY_KEY,
} from './release-evidence-admission.helper';
import { RELEASE_EVIDENCE_PROVIDERS } from './release-evidence.providers';
import { ReleaseEvidenceReaderProvider } from './release-evidence-reader.provider';

const PASS_ROWS = [
  'WIREFLOW_REVIEW',
  'USABILITY_SESSION',
  'DEPLOYED_SYNTHETIC',
  'OBSERVATION_WINDOW',
].map((kind) => ({
  journey_id: 'journey-x',
  kind,
  artifact_digest: 'a'.repeat(64),
  device: 'low-end',
  locale: 'en',
  result: 'PASS',
  recorded_at: new Date(),
}));

async function reader(fail: boolean) {
  const findMany = jest.fn((args: { distinct?: string[] }) => {
    if (fail) return Promise.reject(new Error('db down'));
    return Promise.resolve(
      args.distinct ? [{ journey_id: 'journey-x' }] : PASS_ROWS,
    );
  });
  const provider = new ReleaseEvidenceReaderProvider({
    ux_evidence_records: { findMany },
  } as never);
  await provider.refresh();
  return provider;
}

const context = {
  getHandler: () => function handler() {},
  getClass: () => class Controller {},
} as unknown as ExecutionContext;

const reflector = {
  getAllAndOverride: (key: string) =>
    key === RELEASE_JOURNEY_KEY ? 'journey-x' : undefined,
} as unknown as Reflector;

describe('FR-005 FR-014 the release evidence reader is bound to the admission guard', () => {
  const env = process.env.NODE_ENV;
  beforeAll(() => {
    process.env.NODE_ENV = 'production';
  });
  afterAll(() => {
    process.env.NODE_ENV = env;
  });

  it('FR-005 the application providers give the guard the table reader', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        ...RELEASE_EVIDENCE_PROVIDERS,
        ReleaseAdmissionGuard,
        { provide: PrismaService, useValue: {} },
      ],
    }).compile();
    expect(moduleRef.get(RELEASE_EVIDENCE_READER)).toBe(
      moduleRef.get(ReleaseEvidenceReaderProvider),
    );
  });

  it.each([
    ['every evidence kind passed', false],
    ['the read fails', true],
  ])(
    'FR-014 binding admits nothing more: %s and the operation is still refused',
    async (_name, fail) => {
      const bound = new ReleaseAdmissionGuard(reflector, await reader(fail));
      const unbound = new ReleaseAdmissionGuard(reflector);
      for (const guard of [bound, unbound]) {
        expect(() => guard.canActivate(context)).toThrow(
          ServiceUnavailableException,
        );
      }
    },
  );
});
