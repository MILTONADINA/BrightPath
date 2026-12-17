import { mkdtempSync } from '../../../test/temp-root';
import { NestFactory } from '@nestjs/core';
import { rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { LegacyCredentialRehearsalService } from './legacy-credential-rehearsal.service';
import {
  SessionCustodyRunbookModule,
  createRunbookContext,
  parseRunbookArgs,
  runRunbookCli,
  runbookMain,
} from './legacy-credential-runbook.cli';

const OPERATOR = '00000000-0000-4000-8000-000000000001';

describe('legacy-credential-runbook context and file input', () => {
  afterEach(() => jest.restoreAllMocks());

  it('builds the runbook application context from the runbook module only', async () => {
    const ctx = { close: jest.fn() };
    const create = jest
      .spyOn(NestFactory, 'createApplicationContext')
      .mockResolvedValue(ctx as never);
    await expect(createRunbookContext()).resolves.toBe(ctx);
    expect(create).toHaveBeenCalledWith(SessionCustodyRunbookModule, {
      logger: ['error', 'warn', 'log'],
    });
  });

  it('reads the steps file from disk when no reader is injected', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'runbook-'));
    const file = join(dir, 'steps.json');
    writeFileSync(file, JSON.stringify({ steps: [{ id: 's1' }] }));
    const record = jest.fn().mockResolvedValue({
      receiptId: 'r1',
      digest: 'd1',
      ok: false,
      receipt: { verdict: 'INCOMPLETE' },
    });
    const ctx = {
      get: (token: unknown) =>
        token === LegacyCredentialRehearsalService ? { record } : undefined,
      close: jest.fn().mockResolvedValue(undefined),
    };
    const out = jest.fn();
    try {
      const code = await runRunbookCli(
        ['rehearsal', '--operator', OPERATOR, '--steps', file],
        { createContext: async () => ctx as never, out, err: jest.fn() },
      );
      // a not-ok rehearsal is recorded but is not green
      expect(code).toBe(1);
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({
          operatorId: OPERATOR,
          steps: [{ id: 's1' }],
        }),
      );
      expect(JSON.parse(out.mock.calls[0][0])).toEqual({
        command: 'rehearsal',
        receiptId: 'r1',
        digest: 'd1',
        ok: false,
        verdict: 'INCOMPLETE',
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses unknown flags', () => {
    expect(
      parseRunbookArgs(['inventory', '--operator', OPERATOR, '--bogus', 'x']),
    ).toBeNull();
  });

  const recorderCtx = (
    recorder: object,
    close = jest.fn().mockResolvedValue(undefined),
  ) => ({
    get: () => recorder,
    close,
  });

  it('parameter comparison is green only when activation is allowed', async () => {
    const recorder = {
      recordParameterComparison: jest.fn().mockResolvedValue({
        receiptId: 'r',
        digest: 'd',
        block: { activationAllowed: false },
      }),
    };
    const out = jest.fn();
    const err = jest.fn();
    const close = jest.fn().mockRejectedValue(new Error('close'));
    const code = await runRunbookCli(
      ['parameter-comparison', '--operator', OPERATOR],
      {
        createContext: async () => recorderCtx(recorder, close) as never,
        out,
        err,
      },
    );
    expect(code).toBe(1);
    expect(JSON.parse(out.mock.calls[0][0]).custody).toEqual({
      activationAllowed: false,
    });
    expect(err).toHaveBeenCalledWith(
      'warning: runbook parameter-comparison context close failed',
    );
  });

  it.each([
    [
      new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'gone'),
      `${ErrorCode.RESOURCE_NOT_FOUND}: gone`,
    ],
    [new SyntaxError('bad'), 'CUSTODY.INPUT.INVALID: input file is not JSON'],
    [new TypeError('t'), 'TypeError'],
    ['plain', 'Error'],
  ])('describes refusal %p without leaking detail', async (error, text) => {
    const recorder = {
      recordParameterComparison: jest.fn().mockRejectedValue(error),
    };
    const err = jest.fn();
    const code = await runRunbookCli(
      ['parameter-comparison', '--operator', OPERATOR],
      {
        createContext: async () => recorderCtx(recorder) as never,
        out: jest.fn(),
        err,
      },
    );
    expect(code).toBe(1);
    expect(err).toHaveBeenCalledWith(
      `runbook parameter-comparison refused: ${text}`,
    );
  });

  it('main exits with the CLI code, and 1 when bootstrap fails', async () => {
    const exit = jest.fn();
    const err = jest.fn();
    await runbookMain(['nope'], {
      createContext: jest.fn(),
      out: jest.fn(),
      err,
      exit,
    });
    expect(exit).toHaveBeenCalledWith(2);
    await runbookMain(['inventory', '--operator', OPERATOR], {
      createContext: () => Promise.reject(new TypeError('boom')),
      out: jest.fn(),
      err,
      exit,
    });
    expect(err).toHaveBeenLastCalledWith('runbook bootstrap failed: TypeError');
    expect(exit).toHaveBeenLastCalledWith(1);
  });
});
