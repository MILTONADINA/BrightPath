import { lifecycleCases } from './lms-governance-cases.spec-helper';
import { fixture, actor, NOW, transfer } from './lms-governance.spec-helper';
lifecycleCases('lms_transfer_limits');
it.each([
  { ...transfer, category: '' },
  { ...transfer, limit_bytes: '2048' },
  { ...transfer, limit_bytes: 0 },
  { ...transfer, limit_bytes: 1.5 },
  { ...transfer, limit_bytes: Number.MAX_SAFE_INTEGER + 1 },
  { ...transfer, resumable_approved: null },
  { ...transfer, evidence_ref: '' },
  { ...transfer, resumable_approved: true },
])('rejects unevidenced or invalid transfer limits', async (entry) => {
  const f = fixture('lms_transfer_limits');
  f.source.values = { entries: [entry] };
  await expect(f.service.publish(actor, f.command, NOW)).rejects.toMatchObject({
    response: { code: 'TRANSFER_EVIDENCE_INVALID' },
  });
});
it.each([null, 1024])(
  'refuses missing or mismatched exact storage policy %s',
  async (limit) => {
    const f = fixture('lms_transfer_limits');
    f.storage.maxBytesFor.mockResolvedValue(limit);
    await expect(
      f.service.publish(actor, f.command, NOW),
    ).rejects.toMatchObject({
      response: { code: 'STORAGE_POLICY_PARITY_UNAVAILABLE' },
    });
    expect(f.store.append).not.toHaveBeenCalled();
  },
);
it('retains exact resumable-contract evidence and checks scoped storage parity', async () => {
  const f = fixture('lms_transfer_limits');
  f.source.values = {
    entries: [
      {
        ...transfer,
        resumable_approved: true,
        resumable_evidence_ref: 'resumable-proof-1',
      },
    ],
  };
  await f.service.publish(actor, f.command, NOW);
  expect(f.storage.maxBytesFor).toHaveBeenCalledWith(
    actor.tenantId,
    actor.schoolId,
    'profile-1',
    transfer.category,
  );
});
