import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  GenerateSupportCueDto,
  ReviewSupportCueDto,
  SupportCueQueueQueryDto,
} from './support-cue.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('support cue dto transforms', () => {
  it('accepts a generation intent', async () => {
    const dto = plainToInstance(GenerateSupportCueDto, { intent_id: UUID });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('accepts a review note and rejects an unknown outcome', async () => {
    const ok = plainToInstance(ReviewSupportCueDto, {
      intent_id: UUID,
      outcome: 'CONFIRM',
      note: 'look again',
    });
    expect(await validate(ok)).toHaveLength(0);
    const bad = plainToInstance(ReviewSupportCueDto, {
      intent_id: UUID,
      outcome: 'AUTO',
    });
    expect((await validate(bad)).some((e) => e.property === 'outcome')).toBe(
      true,
    );
  });

  it('coerces the queue limit', async () => {
    const dto = plainToInstance(SupportCueQueueQueryDto, {
      organization_id: UUID,
      limit: '25',
      cursor: UUID,
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(25);
    const over = plainToInstance(SupportCueQueueQueryDto, {
      organization_id: UUID,
      limit: '101',
    });
    expect((await validate(over)).some((e) => e.property === 'limit')).toBe(
      true,
    );
  });
});
