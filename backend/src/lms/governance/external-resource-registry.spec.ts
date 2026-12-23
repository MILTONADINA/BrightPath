import { lifecycleCases } from './lms-governance-cases.spec-helper';
import { fixture, actor, NOW, destination } from './lms-governance.spec-helper';
lifecycleCases('lms_external_resource_registry');
it.each([
  { ...destination, host: '' },
  { ...destination, path_prefix: '' },
  { ...destination, host: 'USER@learning.example' },
  { ...destination, host: 'learning.example:8443' },
  { ...destination, host: 'invalid host' },
  { ...destination, host: 'Learning.example' },
  { ...destination, path_prefix: '/a/../' },
  { ...destination, path_prefix: '/?a=1' },
  { ...destination, path_prefix: '/#fragment' },
  { ...destination, allow_subdomains: null },
  { ...destination, tracking_params_allowed: null },
  { ...destination, redirect_policy: 'anything' },
  { ...destination, age_safety_status: 'unknown' },
  { ...destination, accessibility_status: 'unknown' },
  { ...destination, link_status: 'unknown' },
  { ...destination, link_checked_at: '' },
  { ...destination, link_checked_at: 'not-a-date' },
  { ...destination, alternative_url: 'http://learning.example/' },
  { ...destination, alternative_url: 5 },
  { ...destination, alternative_url: 'invalid' },
])('rejects incomplete, malformed or unsafe review fields', async (entry) => {
  const f = fixture('lms_external_resource_registry');
  f.source.values = { entries: [entry] };
  await expect(f.service.publish(actor, f.command, NOW)).rejects.toMatchObject({
    response: { code: 'REGISTRY_REVIEW_INVALID' },
  });
});
it.each([
  { ...destination, alternative_url: 'https://learning.example/alternative' },
  {
    ...destination,
    age_safety_status: 'unreviewed',
    accessibility_status: 'refused',
    link_status: 'unavailable',
  },
])(
  'retains non-clear review states and explicit alternatives without treating them as approved',
  async (entry) => {
    const f = fixture('lms_external_resource_registry');
    f.source.values = { entries: [entry] };
    await f.service.publish(actor, f.command, NOW);
    expect(f.store.append).toHaveBeenCalledWith(
      actor,
      f.command,
      expect.objectContaining({ values: { entries: [entry] } }),
      expect.any(Function),
    );
  },
);
