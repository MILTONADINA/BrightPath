import {
  DNS_PROOF_LABEL,
  DnsTxtDomainProof,
  isPublicHostName,
} from './domain-proof.dns';

const subject = {
  tenantId: 'tenant-1',
  claimId: 'claim-1',
  domain: 'school.ac.ke',
};
const dnsError = (code: string) => Object.assign(new Error(code), { code });

describe('DnsTxtDomainProof (feature 36 FR-021)', () => {
  const resolveTxt = jest.fn<Promise<string[][]>, [string]>();
  const proof = new DnsTxtDomainProof(() => ({ resolveTxt }));
  const observe = (domain = subject.domain) =>
    proof.observe({ ...subject, domain, challengeRef: 'bp-verify-abc' });

  beforeEach(() => resolveTxt.mockReset());

  it('issues a fresh unguessable token without asking DNS', async () => {
    const first = await proof.issueChallenge(subject);
    const second = await proof.issueChallenge(subject);
    expect(first.challenge_ref).toMatch(/^bp-verify-[0-9a-f]{48}$/);
    expect(second.challenge_ref).not.toBe(first.challenge_ref);
    expect(first.expires_at.getTime()).toBeGreaterThan(
      first.issued_at.getTime(),
    );
    expect(resolveTxt).not.toHaveBeenCalled();
  });

  it('proves only the whole current token at the proof name, chunks joined', async () => {
    resolveTxt.mockResolvedValue([['bp-verify-', 'abc']]);
    await expect(observe()).resolves.toMatchObject({
      status: 'proven',
      challenge_ref: 'bp-verify-abc',
      bound_tenant_id: 'tenant-1',
      bound_claim_id: 'claim-1',
    });
    expect(resolveTxt).toHaveBeenCalledWith(`${DNS_PROOF_LABEL}.school.ac.ke`);
  });

  it.each([
    ['another value', [['bp-verify-abcd']]],
    ['a part of the token', [['bp-verify-ab']]],
    ['contradicting records', [['bp-verify-abc'], ['bp-verify-zzz']]],
    ['no record', []],
  ])('does not prove %s', async (_name, records) => {
    resolveTxt.mockResolvedValue(records);
    await expect(observe()).rejects.toMatchObject({
      code: 'TENANT.DOMAIN.PROOF_INVALID',
    });
  });

  // D1: a Verify refused by DNS wrote nothing, so the same key runs again.
  it('marks every verify refusal as having had no effect', async () => {
    for (const records of [[], [['other']]]) {
      resolveTxt.mockResolvedValue(records);
      await expect(observe()).rejects.toMatchObject({ provenNoEffect: true });
    }
    resolveTxt.mockRejectedValue(dnsError('ETIMEOUT'));
    await expect(observe()).rejects.toMatchObject({ provenNoEffect: true });
    await expect(
      proof.issueChallenge({ ...subject, domain: 'db.internal' }),
    ).rejects.not.toHaveProperty('provenNoEffect');
  });

  it.each([
    ['ENOTFOUND', 'was not found'],
    ['ENODATA', 'was not found'],
    ['ETIMEOUT', 'did not answer'],
    ['ESERVFAIL', 'did not answer'],
  ])('says in a sentence why %s did not verify', async (code, sentence) => {
    resolveTxt.mockRejectedValue(dnsError(code));
    await expect(observe()).rejects.toThrow(sentence);
  });

  it.each([
    '127.0.0.1',
    '::1',
    'localhost',
    'school',
    'printer.local',
    'db.internal',
    'x.in-addr.arpa',
    '-a.ac.ke',
    'a..ke',
    'a.123',
  ])('refuses %s before any lookup', async (domain) => {
    expect(isPublicHostName(domain)).toBe(false);
    await expect(observe(domain)).rejects.toThrow('public domain name');
    await expect(proof.issueChallenge({ ...subject, domain })).rejects.toThrow(
      'public domain name',
    );
    expect(resolveTxt).not.toHaveBeenCalled();
  });
});
