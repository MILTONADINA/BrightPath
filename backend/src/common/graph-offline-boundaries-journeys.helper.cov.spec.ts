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
    expect(isSignedPrivateUrl('https://cdn.example/a?token=idem-test-1')).toBe(
      true,
    );
    expect(isSignedPrivateUrl('https://cdn.example/plain')).toBe(false);
    expect(isSignedPrivateUrl('https://cdn.example/a?name=plain')).toBe(false);
    expect(
      isSignedPrivateUrl(
        'https://cdn.example/storage/v1/object/sign/bucket/file',
      ),
    ).toBe(true);
  });

  it('reports every missing declaration, duplicate id and shared or signed resource', () => {
    const violations = pwaPartitionViolations([
      {
        journeyId: '',
        stores: [],
        projectionTypes: ['p'],
        intentTypes: [],
        retentionRule: '',
        purgeRule: '',
        cacheResources: ['/a?token=idem-test-1'],
      },
      {
        journeyId: 'j-1',
        stores: ['s1'],
        projectionTypes: ['p'],
        intentTypes: [],
        retentionRule: 'keep',
        purgeRule: 'drop',
        cacheResources: ['/a'],
      },
      {
        journeyId: 'j-2',
        stores: ['s'],
        projectionTypes: ['p'],
        intentTypes: [],
        retentionRule: 'keep',
        purgeRule: 'drop',
        cacheResources: ['/a'],
      },
      {
        journeyId: 'j-2',
        stores: ['s'],
        projectionTypes: ['p'],
        intentTypes: [],
        retentionRule: 'keep',
        purgeRule: 'drop',
        cacheResources: [],
      },
    ]);
    expect(violations).toEqual(
      expect.arrayContaining([
        'journey_id_missing',
        'stores_missing:',
        'retention_missing:',
        'purge_missing:',
        'signed_url_declared:',
        'resource_shared:/a',
        'journey_duplicated:j-2',
      ]),
    );
    expect(violations).not.toContain('store_shared:s');
  });
});
