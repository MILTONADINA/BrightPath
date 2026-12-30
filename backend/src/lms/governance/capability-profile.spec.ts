import {
  lifecycleCases,
  defaultCases,
} from './lms-governance-cases.spec-helper';
import { fixture, actor, NOW, capability } from './lms-governance.spec-helper';
lifecycleCases('lms_capability_profile');
defaultCases();
it.each([
  { ...capability, capability: 'unknown' },
  { ...capability, outcome_id: '' },
  { ...capability, operation_id: '' },
  { ...capability, operation_id: 'unadmitted' },
  { ...capability, guardian_reads_enabled: null },
  { ...capability, guardian_reads_enabled: true },
  {
    ...capability,
    guardian_reads_enabled: true,
    guardian_operation_id: 'unadmitted',
  },
])(
  'rejects unadmitted capability/outcome/guardian expansion',
  async (entry) => {
    const f = fixture('lms_capability_profile');
    f.source.values = { entries: [entry] };
    await expect(
      f.service.publish(actor, f.command, NOW),
    ).rejects.toMatchObject({ response: { code: 'CAPABILITY_NOT_ADMITTED' } });
  },
);
it('derives guardian projection only from its independently admitted operation', async () => {
  const f = fixture('lms_capability_profile');
  f.source.values = {
    entries: [
      {
        ...capability,
        guardian_reads_enabled: true,
        guardian_operation_id: 'materials.read',
      },
    ],
  };
  await f.service.publish(actor, f.command, NOW);
  expect(f.store.append).toHaveBeenCalledTimes(1);
});
