import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeApiBaseUrl } from './constants';

describe('marketing API URL contract', () => {
  it('adds the canonical API prefix to a configured backend origin', () => {
    assert.equal(
      normalizeApiBaseUrl('https://api.example.test'),
      'https://api.example.test/api/v1',
    );
  });

  it('does not duplicate an existing API prefix or trailing slash', () => {
    assert.equal(
      normalizeApiBaseUrl('https://api.example.test/api/v1/'),
      'https://api.example.test/api/v1',
    );
  });

  it('rejects unexpected paths instead of silently targeting the wrong API', () => {
    assert.throws(
      () => normalizeApiBaseUrl('https://api.example.test/rest/v1'),
      /path must be empty or exactly \/api\/v1/,
    );
  });
});
