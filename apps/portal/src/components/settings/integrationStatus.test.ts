import { describe, it, expect } from 'vitest';
import {
  CONNECTED_INTEGRATIONS,
  UNAVAILABLE_INTEGRATIONS,
  deriveIntegrationStatus,
  integrationStatusLabel,
} from './integrationStatus';

describe('deriveIntegrationStatus', () => {
  it('reports active only when credentials are stored and the gateway is switched on', () => {
    expect(deriveIntegrationStatus({ is_configured: true }, true)).toBe('active');
    expect(integrationStatusLabel(deriveIntegrationStatus({ is_configured: true }, true))).toBe('Active');
  });

  it('reports configured-but-disabled as off, and fails closed when the enable flag is absent', () => {
    expect(deriveIntegrationStatus({ is_configured: true }, false)).toBe('off');
    expect(deriveIntegrationStatus({ is_configured: true }, undefined)).toBe('off');
    expect(integrationStatusLabel('off')).toBe('Connected · switched off');
  });

  it('never reports active without stored credentials, even if a flag says enabled', () => {
    expect(deriveIntegrationStatus({ is_configured: false }, true)).toBe('not_connected');
    expect(deriveIntegrationStatus(null, true)).toBe('not_connected');
    expect(integrationStatusLabel('not_connected')).toBe('Not connected');
  });
});

describe('integration catalogue', () => {
  it('keeps roadmap-only AI integrations out of the connected list', () => {
    const connectedIds = CONNECTED_INTEGRATIONS.map((i) => i.id);
    expect(connectedIds).toContain('mpesa');
    expect(UNAVAILABLE_INTEGRATIONS.map((i) => i.id)).toContain('ai_notes');
    expect(connectedIds.some((id) => id.startsWith('ai_'))).toBe(false);
    expect(integrationStatusLabel('unavailable')).toBe('Not available yet');
  });
});
