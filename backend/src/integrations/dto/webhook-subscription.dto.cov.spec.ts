import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { WebhookUpdateSubscriptionDto } from './webhook-subscription.dto';

const ORG = '00000000-0000-4000-8000-0000000000a1';
const INTENT = '00000000-0000-4000-8000-0000000000b1';

describe('webhook update dto', () => {
  it('coerces the compare-and-set version', () => {
    const dto = plainToInstance(WebhookUpdateSubscriptionDto, {
      organization_id: ORG,
      intent_id: INTENT,
      version: '2',
    });
    expect(dto.version).toBe(2);
    expect(validateSync(dto)).toHaveLength(0);
  });
});
