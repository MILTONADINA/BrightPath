import { TranscriptActivationEvidenceController } from './transcript-activation-evidence.controller';
import { TranscriptActivationEvidenceService } from './transcript-activation-evidence.service';

/**
 * FR-026 / US-90.14 (BP-BLUEPRINT-0594-001): before transcript activation, independent
 * evidence covers boundaries at every rounding stage, zero or missing credits, a missing
 * scale, snapshot replay, signing, key rotation and revocation. Each case runs a real
 * helper. Race families need database state and stay not_evidenced, so activation stays
 * blocked. Exercised through the service and the controller route.
 */

const CASE_CODES = [
  'FR026.boundary.integer_and_decimal',
  'FR026.rounding.declared_stage_only',
  'FR026.credits.zero_or_missing',
  'FR026.scale.missing_or_withdrawn',
  'FR026.snapshot.replay_content_address',
  'FR026.signing.historical_key_verifies',
  'FR026.signing.substitution_and_tamper_refused',
  'FR026.signing.revocation_and_supersession_state',
  'FR026.snapshot.repeat_correction_race',
  'FR026.appeal.identity_conflict_and_publication_race',
];

const service = new TranscriptActivationEvidenceService();
const controller = new TranscriptActivationEvidenceController(service);

describe('FR-026 / US-90.14 pre-activation evidence set', () => {
  it('FR-026 the evidence set names every family the spec requires, one case each', async () => {
    const report = await controller.report();
    expect(report.cases.map((c) => c.code)).toEqual(CASE_CODES);
  });

  it('FR-026 every in-process case passes against the real helper it names', async () => {
    const report = await controller.report();
    const inProcess = report.cases.filter((c) => c.status !== 'not_evidenced');
    expect(inProcess.length).toBeGreaterThan(0);
    expect(inProcess.filter((c) => c.status !== 'passed')).toEqual([]);
  });

  it('FR-026 activation stays blocked while the race families are not evidenced in-process', async () => {
    const report = await service.report();
    expect(report.status).toBe('blocked');
    expect(report.blocking.map((c) => c.code)).toEqual([
      'FR026.snapshot.repeat_correction_race',
      'FR026.appeal.identity_conflict_and_publication_race',
    ]);
    expect(report.blocking.every((c) => c.status === 'not_evidenced')).toBe(
      true,
    );
  });

  it('FR-026 the boundary case states the endpoint inputs it verified', async () => {
    const report = await service.report();
    const boundary = report.cases.find(
      (c) => c.code === 'FR026.boundary.integer_and_decimal',
    );
    expect(boundary?.status).toBe('passed');
    expect(boundary?.detail).toMatch(/endpoint inputs map as stated/);
  });

  it('FR-026 the controller route answers the same report the service gives', async () => {
    const viaRoute = await controller.report();
    const viaService = await service.report();
    expect(viaRoute.status).toBe(viaService.status);
    expect(viaRoute.cases.map((c) => c.status)).toEqual(
      viaService.cases.map((c) => c.status),
    );
  });
});
