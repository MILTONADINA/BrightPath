import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateInvitationDto } from './create-invitation.dto';

describe('CreateInvitationDto', () => {
  it('validates with metadata provided (L57 arm=0)', async () => {
    const dto = plainToInstance(CreateInvitationDto, { metadata: { key: 'value' }, name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without metadata (L57 arm=1)', async () => {
    const dto = plainToInstance(CreateInvitationDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

});
