import {
  narrowsInterval,
  validateInterval,
} from './learner-relationship.rules';
import { UNCONFIGURED_INVITATION_PORTS } from './identity-invitation.ports';
import { ContactMatchesChannel } from './dto/identity-account.dto';

describe('relationship interval rules', () => {
  const t = (s: string) => new Date(s);
  it('validateInterval rejects NaN dates and non-increasing ranges', () => {
    expect(validateInterval(new Date('x'), null)).toBe('invalid_interval');
    expect(validateInterval(t('2026-01-01'), null)).toBe('ok');
    expect(validateInterval(t('2026-01-01'), new Date('x'))).toBe(
      'invalid_interval',
    );
    expect(validateInterval(t('2026-01-02'), t('2026-01-01'))).toBe(
      'invalid_interval',
    );
    expect(validateInterval(t('2026-01-01'), t('2026-01-02'))).toBe('ok');
  });
  it('narrowsInterval only shortens inside the current interval', () => {
    const open = { effective_from: t('2026-01-01'), effective_to: null };
    expect(narrowsInterval(open, t('2026-01-01'))).toBe(false);
    expect(narrowsInterval(open, t('2026-06-01'))).toBe(true);
    const closed = {
      effective_from: t('2026-01-01'),
      effective_to: t('2026-06-01'),
    };
    expect(narrowsInterval(closed, t('2026-06-01'))).toBe(true);
    expect(narrowsInterval(closed, t('2026-07-01'))).toBe(false);
  });
});

describe('UNCONFIGURED_INVITATION_PORTS', () => {
  it('fails closed on every port', async () => {
    const p = UNCONFIGURED_INVITATION_PORTS as any;
    expect(await p.withinInviterCeiling({})).toBe(false);
    expect(await p.separationOfDutyClear({})).toBe(false);
    expect(await p.deliver({})).toBe('failed');
    expect(await p.grantOnAcceptance({})).toBeNull();
  });
});

describe('ContactMatchesChannel', () => {
  const v = new ContactMatchesChannel();
  const args = (channel: unknown): any => ({ object: { channel } });
  it('matches the contact format to its channel', () => {
    expect(v.validate(' a@b.test ', args('email'))).toBe(true);
    expect(v.validate('nope', args('email'))).toBe(false);
    expect(v.validate(' +254700123456 ', args('phone'))).toBe(true);
    expect(v.validate('0700123456', args('phone'))).toBe(false);
    expect(v.validate('a@b.test', args('fax'))).toBe(false);
    expect(v.validate(42, args('email'))).toBe(false);
    expect(v.defaultMessage()).toBe('new_contact must match the channel');
  });
});
