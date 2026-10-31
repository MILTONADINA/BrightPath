import * as barrel from './transport.helper';
import {
  custodyEventKind,
  isCustodyEventKind,
} from './transport-custody-kind.helper';
import { tripCreateDigest } from './transport-trip-intent.helper';

/**
 * transport.helper.ts is split by concern; it re-exports every symbol it used
 * to define so existing importers keep working.
 */
describe('transport.helper barrel', () => {
  it('still exports every value it exported before the split', () => {
    const expected = [
      'BPA_TRANSPORT_MIGRATION',
      'OPEN_UNCERTAIN_SIGNAL',
      'TRANSPORT_OFFICER_ROLES',
      'TRANSPORT_OPERATOR_ROLES',
      'TRANSPORT_POLICY_CATEGORY',
      'TRANSPORT_SCHEMA',
      'TRANSPORT_TRIPS_UNAPPLIED_OMIT',
      'TransportCustodyOperations',
      'assertRoutePublished',
      'assertTripRouteUnpinned',
      'assignLearnerToTrip',
      'auditTransport',
      'createVehicleWithEvidence',
      'endLearnerTripAssignments',
      'endTripAssignment',
      'escalateIncident',
      'getManifest',
      'getVehicleRecordsView',
      'guardOutage',
      'intentConflict',
      'isInfrastructureOutage',
      'isTransitionRefusal',
      'isUniqueViolation',
      'latestPublishedVersion',
      'listIncidents',
      'listRouteVersions',
      'loadVehicleEvidence',
      'orConflict',
      'publishRouteVersion',
      'readTransportPolicy',
      'recordAlighting',
      'recordBoarding',
      'recordDenial',
      'recordIncident',
      'recordTransportSignal',
      'refusalException',
      'refusalReason',
      'resolveHandover',
      'resolveTripAccess',
      'runTransportOperation',
      'settleLostRace',
      'updateVehicleWithEvidence',
      'upsertVehicleEvidence',
      'vehicleRecordsFor',
      'withDenialAudit',
    ];
    const missing = expected.filter(
      (name) => (barrel as Record<string, unknown>)[name] === undefined,
    );
    expect(missing).toEqual([]);
  });

  it('no longer exports a profile-based tenant lookup (tenant comes from the request)', () => {
    expect(
      (barrel as Record<string, unknown>)['resolveActorTenant'],
    ).toBeUndefined();
  });
});

describe('custody event kind parser', () => {
  it('narrows the four stored kinds and rejects anything else', () => {
    for (const kind of [
      'boarded',
      'alighted',
      'uncertain',
      'uncertain_resolved',
    ]) {
      expect(isCustodyEventKind(kind)).toBe(true);
      expect(custodyEventKind(kind)).toBe(kind);
    }
    expect(isCustodyEventKind('departed')).toBe(false);
    expect(() => custodyEventKind('departed')).toThrow(
      'Stored custody event kind is not recognised',
    );
  });
});

describe('trip create digest', () => {
  const base = {
    vehicle_id: 'v1',
    route_id: null,
    driver_id: null,
    trip_date: new Date('2026-07-14'),
    departure_time: null,
    arrival_time: null,
    purpose: 'field trip',
    status: 'scheduled',
    passengers: null,
    notes: null,
  };

  it('is stable for the same request and changes with every written field', () => {
    const digest = tripCreateDigest(base);
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(tripCreateDigest({ ...base })).toBe(digest);
    for (const changed of [
      { vehicle_id: 'v2' },
      { route_id: 'r1' },
      { driver_id: 'd1' },
      { trip_date: new Date('2026-07-15') },
      { departure_time: '08:00' },
      { arrival_time: '09:00' },
      { purpose: 'other' },
      { status: 'in_progress' },
      { passengers: 3 },
      { notes: 'n' },
    ]) {
      expect(tripCreateDigest({ ...base, ...changed })).not.toBe(digest);
    }
  });
});
