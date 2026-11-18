import { plainToInstance } from 'class-transformer';
import { AuthCeremoniesSplitIdentityDto } from './auth-ceremonies-identity.dto';

describe('AuthCeremoniesSplitIdentityDto', () => {
  it('builds each move through the nested type', () => {
    const dto = plainToInstance(AuthCeremoniesSplitIdentityDto, {
      evidence_refs: ['ref-1'],
      moves: [
        {
          record_type: 'profile',
          record_id: '11111111-1111-4111-8111-111111111111',
          settled: true,
        },
      ],
      intent_id: 'idem-test-1',
    });
    expect(dto.moves[0].record_type).toBe('profile');
    expect(dto.moves[0].settled).toBe(true);
  });
});
