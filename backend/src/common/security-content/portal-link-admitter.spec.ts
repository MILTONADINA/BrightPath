import { GovernedFakeDb } from './governed-fake-db.spec-helper';
import { portalLinkAdmitter } from './portal-link-admitter';
import { RecoveryCeremony } from '../../auth/web-ceremonies/recovery-ceremony.helper';

const OWN = 'https://portal.brightpath.example';

describe('feature 33 FR-032 portal links ask the return list', () => {
  const admitter = (own: string | undefined) => {
    const db = new GovernedFakeDb();
    return { db, admit: portalLinkAdmitter(db.client, own) };
  };

  it('with an empty list passes the own origin and no other', async () => {
    const { admit } = admitter(OWN);
    await expect(admit(`${OWN}/auth/reset`)).resolves.toBe(true);
    await expect(admit('https://other.example.org/x')).resolves.toBe(false);
  });

  it('refuses a staff-issued link, issuing no token, for a refused address', async () => {
    const issueStaff = jest.fn();
    const { admit } = admitter(undefined);
    const ceremony = new RecoveryCeremony({
      origin: OWN,
      admitLink: admit,
      links: { issueStaff },
    } as never);
    await expect(
      ceremony.issueStaffLink('user', {} as never),
    ).rejects.toBeDefined();
    expect(issueStaff).not.toHaveBeenCalled();
  });
});
