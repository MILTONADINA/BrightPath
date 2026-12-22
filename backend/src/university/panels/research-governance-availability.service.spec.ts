import { ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ResearchGovernanceAvailabilityService } from './research-governance-availability.service';

describe('J016/J017 owner-gated research governance', () => {
  const service = new ResearchGovernanceAvailabilityService();

  it('J016 names panel appointment and ending as unavailable, not empty success', () => {
    expect(service.panelAvailability()).toEqual({
      status: 'not_available',
      code: 'RESEARCH_PANEL_LIFECYCLE_NOT_AVAILABLE',
      message:
        'Panel appointment and ending are not available until the institution names its independent research panel appointer through an approved issuer ceremony.',
    });
  });

  it('J016 refuses every appointment or ending attempt with the stable response', () => {
    expect.assertions(6);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        service.requirePanelLifecycle();
        throw new Error('The panel lifecycle unexpectedly admitted a write');
      } catch (error) {
        expect(error).toBeInstanceOf(ServiceUnavailableException);
        if (!(error instanceof ServiceUnavailableException)) throw error;
        expect(error.getStatus()).toBe(503);
        expect(error.getResponse()).toEqual(service.panelAvailability());
      }
    }
  });

  it('J017 names issuer bootstrap and delegation, not data-purpose grants', () => {
    expect(service.capabilityAvailability()).toEqual({
      status: 'not_available',
      code: 'RESEARCH_CAPABILITY_LIFECYCLE_NOT_AVAILABLE',
      message:
        'Research capability issuance and revocation are not available until an independently authorized institution issuer and its bootstrap and delegation ceremony are approved.',
    });
  });

  it('J017 refuses every capability issue or revoke attempt with the stable response', () => {
    expect.assertions(6);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        service.requireCapabilityLifecycle();
        throw new Error(
          'The capability lifecycle unexpectedly admitted a write',
        );
      } catch (error) {
        expect(error).toBeInstanceOf(ServiceUnavailableException);
        if (!(error instanceof ServiceUnavailableException)) throw error;
        expect(error.getStatus()).toBe(503);
        expect(error.getResponse()).toEqual(service.capabilityAvailability());
      }
    }
  });

  it('does not retain a caller-mutated availability answer for either job', () => {
    const panel = service.panelAvailability();
    panel.status = 'ready';
    panel.code = 'caller-changed';
    const capability = service.capabilityAvailability();
    capability.status = 'ready';
    capability.code = 'caller-changed';
    expect(service.panelAvailability().status).toBe('not_available');
    expect(service.panelAvailability().code).toBe(
      'RESEARCH_PANEL_LIFECYCLE_NOT_AVAILABLE',
    );
    expect(service.capabilityAvailability().status).toBe('not_available');
    expect(service.capabilityAvailability().code).toBe(
      'RESEARCH_CAPABILITY_LIFECYCLE_NOT_AVAILABLE',
    );
  });

  it('can be resolved without a database, issuer credential or authority fallback', async () => {
    const module = await Test.createTestingModule({
      providers: [ResearchGovernanceAvailabilityService],
    }).compile();
    const resolved = module.get(ResearchGovernanceAvailabilityService);
    expect(resolved.panelAvailability().status).toBe('not_available');
    expect(resolved.capabilityAvailability().status).toBe('not_available');
    await module.close();
  });
});
