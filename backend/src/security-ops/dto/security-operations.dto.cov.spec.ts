import { plainToInstance } from 'class-transformer';
import {
  SecurityOpsCursorQueryDto,
  SecurityOpsIncidentEvidenceDto,
  SecurityOpsWorkOrderCompleteDto,
} from './security-operations.dto';

describe('security operations dto transforms', () => {
  it('parses a cursor limit and nested typed references', () => {
    expect(
      plainToInstance(SecurityOpsCursorQueryDto, { limit: '25' }).limit,
    ).toBe(25);
    const evidence = plainToInstance(SecurityOpsIncidentEvidenceDto, {
      typed_references: [{ kind: 'note', reference: 'desk-1' }],
      reason: 'first version',
    });
    expect(evidence.typed_references?.[0].kind).toBe('note');
    const complete = plainToInstance(SecurityOpsWorkOrderCompleteDto, {
      intent_id: '11111111-1111-4111-8111-111111111111',
      evidence: [{ kind: 'photo', reference: 'slot-1' }],
    });
    expect(complete.evidence[0].reference).toBe('slot-1');
  });
});
