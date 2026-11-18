import { plainToInstance } from 'class-transformer';
import { CompleteWorkOrderDto } from './maintenance-completion.dto';

describe('CompleteWorkOrderDto nested types', () => {
  it('builds findings detail, parts and meter readings through class-transformer', () => {
    const dto = plainToInstance(CompleteWorkOrderDto, {
      intent_id: '11111111-1111-4111-8111-111111111111',
      workOrderVersion: 3,
      performerRef: '22222222-2222-4222-8222-222222222222',
      performedAt: '2026-11-10T08:30:00Z',
      findingsDetail: {
        parts: [{ part: 'filter', quantity: '1', unit: 'ea' }],
        meterReadings: [{ meter: 'm-1', value: '10.5', unit: 'h' }],
      },
      cost: { amount: '12.00', currency: 'ZAR' },
      financeRef: 'FIN-1',
      inspectionRef: 'INSP-1',
      accepted: true,
    });
    expect(dto.findingsDetail?.parts[0].part).toBe('filter');
    expect(dto.findingsDetail?.meterReadings[0].meter).toBe('m-1');
    expect(dto.cost.amount).toBe('12.00');
  });
});
