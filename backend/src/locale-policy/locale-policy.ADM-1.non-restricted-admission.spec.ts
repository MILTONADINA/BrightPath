import { NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import * as releaseGuard from '../common/guards/release-admission.guard';
import {
  LOCALE_POLICY_OPERATION_KEY,
  LocalePolicyAdmissionGuard,
} from './locale-policy-admission.guard';
import {
  LOCALE_POLICY_OPERATIONS,
  type LocalePolicyOperationId,
} from './locale-policy-operations.catalogue';

/**
 * Feature 24 ADM-1. PROVISIONAL: CTO ruling 2026-12-23 on the pattern of the
 * supervisor's question 14 ruling; owner confirms before main; ledger BM-057.
 */
const LEVEL_OPERATIONS: LocalePolicyOperationId[] = [
  'LOCALE_LEVEL_STRUCTURE_CREATE',
  'LOCALE_LEVEL_STRUCTURE_SUPERSEDE',
  'LOCALE_LEVEL_STRUCTURE_READ',
  'LOCALE_POLICY_READ',
  // Feature 24 SV-1: the variant routes are mounted (platform operators only).
  'LOCALE_VARIANT_DRAFT',
  'LOCALE_VARIANT_PUBLISH',
  'LOCALE_VARIANT_VERSION_READ',
  'LOCALE_JURISDICTION_DRAFT',
  'LOCALE_JURISDICTION_PUBLISH',
  'LOCALE_JURISDICTION_VERSION_READ',
  'PRIVACY_HOLD_DRAFT',
  'PRIVACY_HOLD_PUBLISH',
  'PRIVACY_HOLD_LIFT',
  'PRIVACY_HOLD_READ',
];

function admits(op: LocalePolicyOperationId): boolean {
  class Routes {}
  const handler = () => undefined;
  Reflect.defineMetadata(LOCALE_POLICY_OPERATION_KEY, op, handler);
  const context = new ExecutionContextHost([{}], Routes, handler);
  try {
    return new LocalePolicyAdmissionGuard(new Reflector()).canActivate(context);
  } catch (error) {
    expect(error).toBeInstanceOf(NotFoundException);
    return false;
  }
}

const admitted = () =>
  LOCALE_POLICY_OPERATIONS.map((op) => op.id).filter((id) => admits(id));

describe('feature 24 ADM-1 locale-policy admission by runtime posture', () => {
  const saved = { ...process.env };
  const posture = (env: Record<string, string | undefined>) => {
    delete process.env.NODE_ENV;
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    for (const [key, value] of Object.entries(env))
      if (value !== undefined) process.env[key] = value;
  };
  afterEach(() => {
    jest.restoreAllMocks();
    process.env = { ...saved };
  });

  it.each(['development', 'test'])(
    'ADM-1 NODE_ENV=%s admits exactly the operations whose requirement has no PENDING cell',
    (NODE_ENV) => {
      posture({ NODE_ENV });
      expect(admitted()).toEqual(LEVEL_OPERATIONS);
    },
  );

  it.each([
    ['a production build', { NODE_ENV: 'production' }],
    ['a missing marker', {}],
    ['an unknown marker', { NODE_ENV: 'staging' }],
    ['a hosted build', { NODE_ENV: 'development', VERCEL: '1' }],
    ['a hosted preview', { NODE_ENV: 'test', VERCEL_ENV: 'preview' }],
  ])('ADM-1 %s admits nothing without the signed manifest', (_name, env) => {
    posture(env);
    expect(admitted()).toEqual([]);
  });

  it.each([
    ['true', true],
    ['undefined', undefined],
    ['null', null],
    ['0', 0],
    ['an empty string', ''],
    ['the string "false"', 'false'],
  ] as Array<[string, unknown]>)(
    'ADM-1 a restriction check answering %s opens nothing: only the literal false does',
    (_name, answer) => {
      posture({ NODE_ENV: 'development' });
      jest
        .spyOn(releaseGuard, 'isReleaseRestrictedRuntime')
        .mockReturnValue(answer as boolean);
      expect(admitted()).toEqual([]);
    },
  );

  it('ADM-1 edits no flag', () => {
    expect(LOCALE_POLICY_OPERATIONS.filter((op) => op.admitted)).toEqual([]);
  });
});
