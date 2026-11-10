import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateGradeRevisionDto,
  GradeRevisionHistoryQueryDto,
} from './grade-revision.dto';

const IDEMPOTENCY_UUID = '6f1c2a7e-9b1d-4c6e-8a2f-3d4e5f607182';

describe('CreateGradeRevisionDto action validation', () => {
  const base = {
    client_key: IDEMPOTENCY_UUID,
    reason: 'transcription error',
    base_version: '2026-11-09T10:00:00.000Z',
  };

  it('accepts CORRECT and WITHDRAW', async () => {
    for (const action of ['CORRECT', 'WITHDRAW']) {
      const dto = plainToInstance(CreateGradeRevisionDto, { ...base, action });
      expect(await validate(dto)).toHaveLength(0);
    }
  });

  it('rejects an action outside GRADE_REVISION_ACTIONS', async () => {
    const dto = plainToInstance(CreateGradeRevisionDto, {
      ...base,
      action: 'DELETE',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('action');
  });
});

describe('GradeRevisionHistoryQueryDto limit validation', () => {
  it('accepts a limit of 100', async () => {
    const dto = plainToInstance(GradeRevisionHistoryQueryDto, { limit: '100' });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a limit above 100', async () => {
    const dto = plainToInstance(GradeRevisionHistoryQueryDto, { limit: '101' });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('limit');
  });

  it('rejects a limit of 0', async () => {
    const dto = plainToInstance(GradeRevisionHistoryQueryDto, { limit: '0' });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('limit');
  });
});
