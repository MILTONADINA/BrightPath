import {
  replayPayloadMatches,
  storedLocation,
  type StoredReplayRow,
} from './transport-replay-payload.helper';

const at = new Date('2026-01-01T08:00:00Z');
const stored = (over: Partial<StoredReplayRow> = {}): StoredReplayRow => ({
  recipient_ref: 'guardian-1',
  verification_ref: null,
  kind: 'alighted',
  location_present: false,
  stop_label: null,
  captured_at: at,
  ...over,
});

describe('replayPayloadMatches', () => {
  it('matches when every field the request carries equals the stored row', () => {
    expect(
      replayPayloadMatches(stored(), {
        captured_at: new Date(at),
        recipient_ref: 'guardian-1',
        verification_ref: null,
        kind: 'alighted',
      }),
    ).toBe(true);
  });

  it('ignores fields the request does not carry', () => {
    expect(replayPayloadMatches(stored(), {})).toBe(true);
  });

  it('rejects another recipient, another capture time and a null-vs-value difference', () => {
    expect(
      replayPayloadMatches(stored(), { recipient_ref: 'someone-else' }),
    ).toBe(false);
    expect(
      replayPayloadMatches(stored(), {
        captured_at: new Date('2026-01-01T08:00:01Z'),
      }),
    ).toBe(false);
    expect(replayPayloadMatches(stored(), { verification_ref: 'id-1' })).toBe(
      false,
    );
  });
});

describe('storedLocation', () => {
  it('keeps the stop label only while a location is present', () => {
    expect(storedLocation(true, 'Main gate')).toEqual({
      location_present: true,
      stop_label: 'Main gate',
    });
    expect(storedLocation(false, 'Main gate')).toEqual({
      location_present: false,
      stop_label: null,
    });
    expect(storedLocation(undefined, undefined)).toEqual({
      location_present: false,
      stop_label: null,
    });
    expect(storedLocation(true, null)).toEqual({
      location_present: true,
      stop_label: null,
    });
  });
});
