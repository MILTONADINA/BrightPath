import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { draftSupportCueFromIndicator } from './support-cue-generator.helper';
import { SupportCuePolicyError } from './lms-analytics-recognition.helper';
import {
  SupportCueGenerationService,
  statusFromCompleteness,
} from './support-cue-generation.service';

jest.mock('./support-cue-generator.helper', () => ({
  draftSupportCueFromIndicator: jest.fn(),
}));

const draft = draftSupportCueFromIndicator as jest.Mock;
const scope = { tenantId: 't1', organizationId: 'org-1' };
const completeness = { present: ['a'], missing: ['b'], stale: [] };

function svc() {
  const store = {
    isReviewerForLeaf: jest.fn().mockResolvedValue(true),
    findByIntent: jest.fn().mockResolvedValue(null),
    findIndicatorValue: jest
      .fn()
      .mockResolvedValue({ studentId: 's1', completeness }),
    insertCue: jest.fn(),
  };
  return { store, service: new SupportCueGenerationService(store as never) };
}

describe('support cue generation', () => {
  beforeEach(() => draft.mockReset());

  it('maps completeness to NO_DATA, COMPLETE, and PARTIAL', () => {
    expect(
      statusFromCompleteness({ present: [], missing: [], stale: [] }),
    ).toBe('NO_DATA');
    expect(
      statusFromCompleteness({ present: ['a'], missing: [], stale: [] }),
    ).toBe('COMPLETE');
    expect(statusFromCompleteness(completeness)).toBe('PARTIAL');
  });

  it('hides a non-reviewer and a missing value', async () => {
    const { store, service } = svc();
    store.isReviewerForLeaf.mockResolvedValueOnce(false);
    await expect(
      service.generateFromIndicatorValue(scope, 'u1', {
        valueId: 'v1',
        intentId: 'idem-test-1',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    store.findIndicatorValue.mockResolvedValueOnce(null);
    await expect(
      service.generateFromIndicatorValue(scope, 'u1', {
        valueId: 'v1',
        intentId: 'idem-test-1',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('replays the same value and conflicts a different one', async () => {
    const { store, service } = svc();
    store.findByIntent.mockResolvedValue({
      id: 'c1',
      sourceValueId: 'v1',
      state: 'SUGGESTED',
    });
    await expect(
      service.generateFromIndicatorValue(scope, 'u1', {
        valueId: 'v1',
        intentId: 'idem-test-1',
      }),
    ).resolves.toEqual({ cueId: 'c1', state: 'SUGGESTED' });
    store.findByIntent.mockResolvedValue({
      id: 'c1',
      sourceValueId: 'other',
      state: 'SUGGESTED',
    });
    await expect(
      service.generateFromIndicatorValue(scope, 'u1', {
        valueId: 'v1',
        intentId: 'idem-test-1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a policy error or a null draft, and writes a cue', async () => {
    const { store, service } = svc();
    draft.mockImplementationOnce(() => {
      throw new SupportCuePolicyError('SUPPORT_CUE.POLICY');
    });
    await expect(
      service.generateFromIndicatorValue(scope, 'u1', {
        valueId: 'v1',
        intentId: 'idem-test-1',
      }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    draft.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    await expect(
      service.generateFromIndicatorValue(scope, 'u1', {
        valueId: 'v1',
        intentId: 'idem-test-2',
      }),
    ).rejects.toThrow('boom');
    draft.mockReturnValueOnce(null);
    await expect(
      service.generateFromIndicatorValue(scope, 'u1', {
        valueId: 'v1',
        intentId: 'idem-test-3',
      }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);

    draft.mockReturnValue({
      reasonCodes: ['LOW'],
      sources: ['grades'],
      missingSources: [],
      limits: 'limits',
      state: 'SUGGESTED',
    });
    const created = await service.generateFromIndicatorValue(scope, 'u1', {
      valueId: 'v1',
      intentId: 'idem-test-4',
    });
    expect(created.state).toBe('SUGGESTED');
    expect(store.insertCue).toHaveBeenCalledWith(
      scope,
      expect.objectContaining({
        studentId: 's1',
        sourceValueId: 'v1',
        intentId: 'idem-test-4',
      }),
    );
  });

  it('replays after an intent race and rethrows when the winner is missing', async () => {
    const { store, service } = svc();
    draft.mockReturnValue({
      reasonCodes: ['LOW'],
      sources: ['grades'],
      missingSources: [],
      limits: 'limits',
      state: 'SUGGESTED',
    });
    store.insertCue.mockRejectedValueOnce(new Error('INTENT_ALREADY_RECORDED'));
    store.findByIntent.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    await expect(
      service.generateFromIndicatorValue(scope, 'u1', {
        valueId: 'v1',
        intentId: 'idem-test-5',
      }),
    ).rejects.toThrow('INTENT_ALREADY_RECORDED');
    store.insertCue.mockRejectedValueOnce(new Error('INTENT_ALREADY_RECORDED'));
    store.findByIntent
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'c9', sourceValueId: 'v1' });
    await expect(
      service.generateFromIndicatorValue(scope, 'u1', {
        valueId: 'v1',
        intentId: 'idem-test-6',
      }),
    ).resolves.toEqual({ cueId: 'c9', state: 'SUGGESTED' });
    store.insertCue.mockRejectedValueOnce('nope');
    await expect(
      service.generateFromIndicatorValue(scope, 'u1', {
        valueId: 'v1',
        intentId: 'idem-test-7',
      }),
    ).rejects.toBe('nope');
  });
});
