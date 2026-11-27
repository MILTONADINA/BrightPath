import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { Prisma } from '@prisma/client';
import {
  RecordBoundariesTransferSourceDecisionDto,
  RecordBoundariesTransferDestinationDecisionDto,
} from './dto/transfer-decision.dto';
import { RecordBoundariesTransferCreateRequestDto } from './dto/transfer-request.dto';
import {
  RecordBoundariesTransferPacketResponseDto,
  RecordBoundariesTransferSourceViewResponseDto,
  RecordBoundariesTransferDestinationViewResponseDto,
} from './dto/transfer-response.dto';
import {
  assertLearnerAtSource,
  assertNoOpenTransfer,
  mapTransferRequestWriteError,
} from './transfer-request.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

const U = '11111111-1111-4111-8111-111111111111';

describe('transfer dto validation', () => {
  it('accepts a valid source decision and rejects a bad one', async () => {
    const ok = plainToInstance(RecordBoundariesTransferSourceDecisionDto, {
      decision: 'approve',
      reason: 'ok',
      intent_id: U,
    });
    expect(await validate(ok)).toHaveLength(0);
    const bad = plainToInstance(RecordBoundariesTransferSourceDecisionDto, {
      decision: 'maybe',
      reason: 'x'.repeat(501),
      intent_id: 'nope',
    });
    const errs = await validate(bad);
    expect(errs.map((e) => e.property).sort()).toEqual([
      'decision',
      'intent_id',
      'reason',
    ]);
  });

  it('accepts a valid destination decision and rejects a bad one', async () => {
    const ok = plainToInstance(RecordBoundariesTransferDestinationDecisionDto, {
      decision: 'accept',
      intent_id: U,
    });
    expect(await validate(ok)).toHaveLength(0);
    const bad = plainToInstance(
      RecordBoundariesTransferDestinationDecisionDto,
      {
        decision: 'approve',
        intent_id: U,
      },
    );
    expect((await validate(bad)).map((e) => e.property)).toEqual(['decision']);
  });

  it('validates the create request', async () => {
    const ok = plainToInstance(RecordBoundariesTransferCreateRequestDto, {
      organization_id: U,
      destination_organization_id: U,
      learner_id: U,
      effective_date: '2027-01-11',
      intent_id: U,
    });
    expect(await validate(ok)).toHaveLength(0);
    const bad = plainToInstance(RecordBoundariesTransferCreateRequestDto, {
      organization_id: U,
      destination_organization_id: U,
      learner_id: U,
      effective_date: '2027-13-40',
      intent_id: U,
    });
    expect((await validate(bad)).map((e) => e.property)).toEqual([
      'effective_date',
    ]);
  });

  it('exposes the response dto classes with inheritance', () => {
    const src = new RecordBoundariesTransferSourceViewResponseDto();
    const dst = new RecordBoundariesTransferDestinationViewResponseDto();
    expect(src).toBeInstanceOf(RecordBoundariesTransferPacketResponseDto);
    expect(dst).toBeInstanceOf(RecordBoundariesTransferPacketResponseDto);
  });
});

describe('transfer-request.helper', () => {
  const mk = (found: unknown) => ({
    students: { findFirst: jest.fn().mockResolvedValue(found) },
    internal_transfers: { findFirst: jest.fn().mockResolvedValue(found) },
  });

  it('assertLearnerAtSource scopes by tenant and school', async () => {
    const tx = mk({ id: 'l' });
    await expect(
      assertLearnerAtSource(tx as never, 't', 'o', 'l'),
    ).resolves.toBeUndefined();
    expect(tx.students.findFirst.mock.calls[0][0].where).toEqual({
      id: 'l',
      tenant_id: 't',
      organization_id: 'o',
      deleted_at: null,
    });
    await expect(
      assertLearnerAtSource(mk(null) as never, 't', 'o', 'l'),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('assertNoOpenTransfer rejects when one is open', async () => {
    await expect(
      assertNoOpenTransfer(mk(null) as never, 't', 'o', 'l'),
    ).resolves.toBeUndefined();
    await expect(
      assertNoOpenTransfer(mk({ id: 'x' }) as never, 't', 'o', 'l'),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('maps unique violations', () => {
    const mkErr = (target: string) =>
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
        meta: { target },
      });
    const intent = mapTransferRequestWriteError(
      mkErr('request_intent_key'),
    ) as DomainException;
    expect(intent.getResponse()).toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    const open = mapTransferRequestWriteError(mkErr('one_open'));
    expect(open).toBeInstanceOf(DomainException);
    const plain = new Error('boom');
    expect(mapTransferRequestWriteError(plain)).toBe(plain);
  });
});
