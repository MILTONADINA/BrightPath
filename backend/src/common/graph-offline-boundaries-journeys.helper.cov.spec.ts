import {
  isSignedPrivateUrl,
  pwaPartitionViolations,
} from './graph-offline-boundaries-journeys.helper';

describe('offline boundary journey gaps', () => {
  it('flags a journey that declares no projection or intent types', () => {
    const violations = pwaPartitionViolations([
      {
        journeyId: 'j-1',
        stores: ['store-a'],
        projectionTypes: [],
        intentTypes: [],
        retentionRule: 'keep',
        purgeRule: 'drop',
        cacheResources: [],
      },
    ]);
    expect(violations).toContain('types_missing:j-1');
  });

  it('flags a store used by two journeys', () => {
    const journey = {
      stores: ['store-a'],
      projectionTypes: ['p'],
      intentTypes: [],
      retentionRule: 'keep',
      purgeRule: 'drop',
      cacheResources: [],
    };
    const violations = pwaPartitionViolations([
      { ...journey, journeyId: 'j-1' },
      { ...journey, journeyId: 'j-2' },
    ]);
    expect(violations).toContain('store_shared:store-a');
  });

  it('treats a signature query parameter as a private signed url', () => {
    expect(isSignedPrivateUrl('https://cdn.example/a?token=idem-test-1')).toBe(true);
    expect(isSignedPrivateUrl('https://cdn.example/plain')).toBe(false);
    expect(isSignedPrivateUrl('https://cdn.example/a?name=plain')).toBe(false);
    expect(isSignedPrivateUrl('https://cdn.example/storage/v1/object/sign/bucket/file')).toBe(true);
  });
});
