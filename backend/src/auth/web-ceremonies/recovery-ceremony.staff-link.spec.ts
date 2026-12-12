import { RecoveryCeremony } from './recovery-ceremony.helper';
import { CeremonyLinkStore, type StaffIssueHooks } from './ceremony-link.store';
import { DisabledWebCeremonyProvider } from './ceremony-provider.port';
import { prismaSqlDouble } from '../../common/testing/prisma-sql.spec-helper';

/**
 * INV-SEC-220: the staff sibling of issueAndDeliver returns the link and never
 * reaches the mailer or the provider delivery; an origin the ceremony's own
 * same-origin proof would refuse yields no link and writes nothing.
 */
const USER = '22222222-2222-4222-8222-222222222222';
const hooks: StaffIssueHooks = {
  admit: jest.fn().mockResolvedValue(true),
  record: jest.fn().mockResolvedValue(undefined),
};

function build(origin: string) {
  const db = prismaSqlDouble();
  const links = new CeremonyLinkStore(db, null);
  const issueStaff = jest
    .spyOn(links, 'issueStaff')
    .mockResolvedValue({ token: 'T'.repeat(43), linkId: 'l1' });
  const provider = new DisabledWebCeremonyProvider();
  const deliverLink = jest.spyOn(provider, 'deliverLink');
  const ceremony = new RecoveryCeremony({
    db,
    links,
    provider,
    sessions: { revokeAll: jest.fn() },
    revokeBearerSessions: jest.fn(),
    revokeProviderSessions: jest.fn(),
    reconcileProviderSessions: jest.fn(),
    signals: { emit: jest.fn() },
    origin,
    now: () => 1_800_000_000_000,
  });
  return { ceremony, issueStaff, deliverLink };
}

describe('INV-SEC-220 RecoveryCeremony.issueStaffLink', () => {
  it('returns the fragment link on the bound origin and never delivers it', async () => {
    const t = build('https://portal.example.test');
    await expect(t.ceremony.issueStaffLink(USER, hooks)).resolves.toBe(
      `https://portal.example.test/auth/recovery#token=${'T'.repeat(43)}`,
    );
    expect(t.issueStaff).toHaveBeenCalledWith(
      USER,
      'PASSWORD_RECOVERY',
      'https://portal.example.test',
      1_800_000_000_000,
      hooks,
    );
    expect(t.deliverLink).not.toHaveBeenCalled();
  });

  it('returns null when the store does not admit', async () => {
    const t = build('https://portal.example.test');
    t.issueStaff.mockResolvedValue(null);
    await expect(t.ceremony.issueStaffLink(USER, hooks)).resolves.toBeNull();
  });

  it.each([
    '',
    'http://portal.example.test',
    'https://portal.example.test/path',
    'https://portal.example.test/',
    'not a url',
  ])('refuses before any write on the unusable origin %j', async (origin) => {
    const t = build(origin);
    await expect(t.ceremony.issueStaffLink(USER, hooks)).rejects.toBeDefined();
    expect(t.issueStaff).not.toHaveBeenCalled();
  });
});
