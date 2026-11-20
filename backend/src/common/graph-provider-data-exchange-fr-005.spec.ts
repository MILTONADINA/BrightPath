import { ErrorCode } from './errors/error-codes';
import {
  IdentifierMappingFact,
  resolveAuthoritativeIdentity,
} from './graph-provider-data-exchange-policy-helper';

const mapping = (
  over: Partial<IdentifierMappingFact> = {},
): IdentifierMappingFact => ({
  internalId: 'stu-1',
  externalId: 'KNEC-001',
  connection: 'knec',
  effectiveFrom: '2026-01-01',
  effectiveTo: null,
  provenance: 'registry-export-2026',
  ...over,
});

describe('BP-BLUEPRINT-0458-001 FR-005 no authoritative import by name match', () => {
  it('refuses a name match with identity-mapping-required', () => {
    const v = resolveAuthoritativeIdentity({
      connection: 'knec',
      basis: 'name',
      nameMatchCount: 1,
      mappings: [mapping()],
    });
    expect(v).toMatchObject({
      allowed: false,
      code: ErrorCode.IDENTITY_MAPPING_REQUIRED,
    });
  });

  it('refuses a text reference', () => {
    const v = resolveAuthoritativeIdentity({
      connection: 'knec',
      basis: 'text_reference',
      mappings: [mapping()],
    });
    expect(v).toMatchObject({
      allowed: false,
      code: ErrorCode.IDENTITY_MAPPING_REQUIRED,
    });
  });

  it('refuses two same-name learners as AMBIGUOUS_IDENTITY', () => {
    const v = resolveAuthoritativeIdentity({
      connection: 'knec',
      basis: 'name',
      nameMatchCount: 2,
      mappings: [],
    });
    expect(v).toMatchObject({
      allowed: false,
      code: ErrorCode.AMBIGUOUS_IDENTITY,
    });
  });

  it('accepts a verified identifier with provenance', () => {
    const v = resolveAuthoritativeIdentity({
      connection: 'knec',
      basis: 'verified_identifier',
      externalId: 'KNEC-001',
      mappings: [mapping()],
    });
    expect(v).toEqual({ allowed: true, value: { internalId: 'stu-1' } });
  });

  it('refuses a mapping without provenance and an unknown identifier', () => {
    const noProv = resolveAuthoritativeIdentity({
      connection: 'knec',
      basis: 'verified_identifier',
      externalId: 'KNEC-001',
      mappings: [mapping({ provenance: ' ' })],
    });
    const unknown = resolveAuthoritativeIdentity({
      connection: 'knec',
      basis: 'verified_identifier',
      externalId: 'NOPE',
      mappings: [mapping()],
    });
    expect(noProv).toMatchObject({
      allowed: false,
      code: ErrorCode.IDENTITY_MAPPING_REQUIRED,
    });
    expect(unknown).toMatchObject({
      allowed: false,
      code: ErrorCode.IDENTITY_MAPPING_REQUIRED,
    });
  });

  it('refuses one external identifier mapped to two learners', () => {
    const v = resolveAuthoritativeIdentity({
      connection: 'knec',
      basis: 'verified_identifier',
      externalId: 'KNEC-001',
      mappings: [mapping(), mapping({ internalId: 'stu-2' })],
    });
    expect(v).toMatchObject({
      allowed: false,
      code: ErrorCode.AMBIGUOUS_IDENTITY,
    });
  });

  it('does not match a mapping from another connection', () => {
    const v = resolveAuthoritativeIdentity({
      connection: 'knec',
      basis: 'verified_identifier',
      externalId: 'KNEC-001',
      mappings: [mapping({ connection: 'other' })],
    });
    expect(v.allowed).toBe(false);
  });
});
