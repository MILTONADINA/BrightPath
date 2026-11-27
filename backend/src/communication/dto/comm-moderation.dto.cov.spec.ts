import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CommModerationRestoreDto } from './comm-moderation.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('CommModerationRestoreDto', () => {
  it('requires a purpose only for a recipient relationship remedy', async () => {
    const dto = plainToInstance(CommModerationRestoreDto, {
      intent_id: UUID,
      reasons: 'because',
      remedies: [
        { kind: 'file_access', target_ref: UUID },
        {
          kind: 'recipient_relationship',
          target_ref: UUID,
          purpose: 'guardian_messaging',
        },
      ],
    });
    expect(dto.remedies[0]).toBeInstanceOf(Object);
    expect(dto.remedies[1].purpose).toBe('guardian_messaging');
    expect(await validate(dto)).toEqual([]);
    const missing = plainToInstance(CommModerationRestoreDto, {
      intent_id: UUID,
      reasons: 'because',
      remedies: [{ kind: 'recipient_relationship', target_ref: UUID }],
    });
    const errors = await validate(missing);
    expect(errors.length).toBeGreaterThan(0);
  });
});
