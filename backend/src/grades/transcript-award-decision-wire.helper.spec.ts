import type { transcript_award_decisions } from '@prisma/client';
import { toAwardDecisionWire } from './transcript-award-decision-wire.helper';

const row = {
  id: '11111111-1111-4111-8111-111111111111',
  tenant_id: '22222222-2222-4222-8222-222222222222',
  student_id: '33333333-3333-4333-8333-333333333333',
  award_code: 'KCSE',
  status: 'approved',
  consent: 'granted',
  intent_id: '44444444-4444-4444-8444-444444444444',
  recorded_seq: 9007199254740993n,
  recorded_by: '55555555-5555-4555-8555-555555555555',
  recorded_at: new Date('2026-11-17T00:00:00Z'),
  corrects_decision_id: null,
} as unknown as transcript_award_decisions;

describe('toAwardDecisionWire (FR-025 award decision response)', () => {
  it('a raw award-decision row cannot be serialised as JSON', () => {
    expect(() => JSON.stringify(row)).toThrow(TypeError);
  });

  it('the wire shape serialises and keeps the full int64 sequence exactly', () => {
    const json = JSON.parse(JSON.stringify(toAwardDecisionWire(row)));
    expect(json.recorded_seq).toBe('9007199254740993');
    expect(json.id).toBe(row.id);
  });
});
