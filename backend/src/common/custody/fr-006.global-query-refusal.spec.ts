import { DomainException } from '../errors';
import {
  GLOBAL_QUERY_CATALOGUE,
  GlobalQueryCatalogue,
  GlobalQueryClass,
} from './global-query-catalogue';

describe('FR-006 unclassified global query refuses', () => {
  const cat = new GlobalQueryCatalogue([
    {
      operationId: 'platform.tenants.list',
      queryClass: GlobalQueryClass.CONTROL_PLANE,
      authorization: 'PlatformOperatorGuard',
      scopeDerivation: 'all tenants, operator principal only',
    },
  ]);

  it('refuses an unregistered operation', () => {
    expect(() => cat.assertClassified('students.list')).toThrow(
      DomainException,
    );
  });

  it('refuses a registered operation used under the wrong class', () => {
    expect(() =>
      cat.assertClassified('platform.tenants.list', GlobalQueryClass.PUBLIC),
    ).toThrow(DomainException);
  });

  it('returns the registration for a classified operation', () => {
    expect(cat.assertClassified('platform.tenants.list').queryClass).toBe(
      GlobalQueryClass.CONTROL_PLANE,
    );
  });

  it('rejects a registration without independent authorization or scope', () => {
    expect(
      () =>
        new GlobalQueryCatalogue([
          {
            operationId: 'x',
            queryClass: GlobalQueryClass.PUBLIC,
            authorization: '',
            scopeDerivation: 'y',
          },
        ]),
    ).toThrow(/independent authorization/);
  });

  it('rejects duplicate and unknown-class registrations', () => {
    const r = {
      operationId: 'x',
      queryClass: GlobalQueryClass.PUBLIC,
      authorization: 'a',
      scopeDerivation: 's',
    };
    expect(() => new GlobalQueryCatalogue([r, r])).toThrow(/Duplicate/);
    expect(
      () =>
        new GlobalQueryCatalogue([
          { ...r, queryClass: 'WILDCARD' as unknown as GlobalQueryClass },
        ]),
    ).toThrow(/Unknown global query class/);
  });

  it('the shipped catalogue classifies the audit-search control plane', () => {
    expect(
      GLOBAL_QUERY_CATALOGUE.classify('audit.search.control_plane'),
    ).not.toBeNull();
    expect(GLOBAL_QUERY_CATALOGUE.classify('anything.else')).toBeNull();
  });
});
