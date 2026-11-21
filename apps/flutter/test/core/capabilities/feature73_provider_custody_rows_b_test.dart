// Feature 73 (BPB-PROVIDER-CUSTODY), second half of the requirement rows in
// document order: FR-013 to FR-021 (FR-012 lives beside the file-effect code it
// exercises). Every row is titled NOT_PROVEN with the exact missing piece:
// the provider/currency/account decision matrix, the evidence evaluation, the
// Edge Function contract and the signed release enforcer are backend
// concerns, and apps/flutter/lib has no provider integration surface, no
// provider decision model and no channel or money dispatch path at all.
//
// What IS true on the native client is driven here on real code: the closed
// native operation catalogue and the Drift offline-operation records (a
// provider operation is not in the catalogue and is refused before any row is
// written), the default-deny capability route gate, the per-item ADMITTED
// filtering of the projection parser, the projection's single evidence state,
// and the refusal to queue an effectful provider operation.
import 'package:brightpath/core/capabilities/capability_admission.dart';
import 'package:brightpath/core/capabilities/capability_destination_rules.dart';
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:brightpath/core/capabilities/capability_projection_parser.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/offline/offline_envelope_contract.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/offline_admission_fixtures.dart';

const _me =
    CapabilityPrincipal(userId: 'u1', tenantId: 't1', organizationId: 's1');
const _ctx = CapabilityContext(principal: _me, nowMs: 5000, maxAgeMs: 60000);

const _gradesRules = <CapabilityRouteRule>[
  CapabilityRouteRule(
    routePrefix: '/grades/entry',
    operationId: 'grades.entry.record',
  ),
  CapabilityRouteRule(
    routePrefix: '/timetable',
    operationId: 'timetable.view',
  ),
];

/// Every label a careless client might map a provider capability onto: the
/// operation ids, the route paths and the provider/account names themselves.
CapabilityProjection _everything() => CapabilityProjection.fetched(
      releaseState: CapabilityReleaseState.admitted,
      reasonCode: 'admitted',
      admittedOperationIds: {
        'integration.provider.enable',
        'integration.google_classroom.sync',
        'payment.collection.mpesa',
        'messaging.sms.dispatch',
        'settings.integrations',
        '/settings/integrations',
        '/integrations',
        '/payments/initiate',
        '/grades/entry',
      },
      complete: true,
      principal: _me,
      fetchedAtMs: 5000,
    );

CapabilityProjection _admitting(Set<String> ids, {int fetchedAtMs = 5000}) =>
    CapabilityProjection.fetched(
      releaseState: CapabilityReleaseState.admitted,
      reasonCode: 'admitted',
      admittedOperationIds: ids,
      complete: true,
      principal: _me,
      fetchedAtMs: fetchedAtMs,
    );

Map<String, Object?> _page({
  String releaseState = 'ADMITTED',
  String reasonCode = 'admitted',
  required List<Map<String, Object?>> items,
  Map<String, Object?> extra = const {},
}) =>
    {
      'surface': CapabilityProjectionParser.nativeSurface,
      'release_state': releaseState,
      'reason_code': reasonCode,
      'items': items,
      'meta': {'has_more': false, 'complete': true},
      ...extra,
    };

SyncOperation _providerOp(String table) => SyncOperation(
      id: 'provider-op-1',
      type: SyncOperationType.create,
      table: table,
      entityId: 'integration-1',
      data: const {
        'provider': 'google_classroom',
        'operation': 'integration.oauth.start',
      },
      tenantId: 'tenant-a',
      userId: 'u1',
      organizationId: 'org-a',
    );

SyncOperation _messageOp() => SyncOperation(
      id: 'message-op-1',
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'conversation-1',
      data: const {'body': 'hello'},
      tenantId: 'tenant-a',
      userId: 'u1',
      organizationId: 'org-a',
    );

SyncOperation _attendanceOp() => SyncPayloads.attendanceOp(
      classId: 'class-1',
      date: '2026-11-12',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: 'tenant-a',
      userId: 'u1',
    );

void main() {
  test(
    'BP-INT-PROVIDER-001 FR-013 NOT_PROVEN (the versioned country/currency/'
    'provider/capability matrix is a backend catalogue row; no native model '
    'or integrations destination carries or advertises it)',
    () {
      // A projection page may name a provider operation and carry a full
      // decision matrix; the native contract keeps only the flat ADMITTED id
      // set and ignores the matrix fields entirely.
      final projection = CapabilityProjectionParser.fromPages(
        [
          _page(
            items: [
              {
                'operation_id': 'integration.provider.enable',
                'release_state': 'ADMITTED',
              },
            ],
            extra: {
              'provider': 'M-Pesa',
              'country': 'KE',
              'currency': 'KES',
              'account_ref': 'acct-1',
              'environment': 'live',
              'custody': 'backend_encrypted',
              'callback_authority': 'nestjs',
              'limits': {'min_minor': 100, 'max_minor': 250000},
              'cost_owner': 'school',
              'reconciliation_runbook': 'ops/runbooks/mpesa.md',
            },
          ),
        ],
        principal: _me,
        fetchedAtMs: 5000,
      );

      expect(projection.admittedOperationIds, {'integration.provider.enable'});
      // No rule maps any provider or integration path, so a matrix-bearing
      // projection still discovers nothing.
      expect(capabilityRuleFor('/integrations/provider/mpesa'), isNull);
      expect(
        isRouteAdmitted('/integrations/provider/mpesa', projection, _ctx),
        isFalse,
      );
      expect(
        nativeCapabilityRules.map((rule) => rule.routePrefix).where(
              (prefix) =>
                  prefix.contains('integration') || prefix.contains('provider'),
            ),
        isEmpty,
      );
    },
  );

  test(
    'BP-INT-PROVIDER-001 FR-014 NOT_PROVEN (per-capability evidence — '
    'expired, sandbox-only or revoked — is evaluated by the backend provider '
    'decision; the native client holds one projection-level admission state, '
    'so losing it degrades every gated route together)',
    () {
      // Two independently ruled capabilities: only the admitted one is shown.
      final admitted = _admitting({'grades.entry.record'});
      expect(
        isRouteAdmitted('/grades/entry', admitted, _ctx, rules: _gradesRules),
        isTrue,
      );
      expect(
        isRouteAdmitted('/timetable', admitted, _ctx, rules: _gradesRules),
        isFalse,
      );

      // The evidence state is NOT per capability: once the same projection is
      // past its bounded max age, the unrelated route the server never
      // questioned goes dark with it. Nothing here represents "this one
      // capability's evidence expired; the rest and the reconciliation path
      // stay" — that evaluation exists only in the backend decision.
      const aged = CapabilityContext(
        principal: _me,
        nowMs: 106000,
        maxAgeMs: 60000,
      );
      expect(admitted.usability(aged), CapabilityUsability.stale);
      expect(
        isRouteAdmitted('/grades/entry', admitted, aged, rules: _gradesRules),
        isFalse,
      );
      expect(
        isRouteAdmitted('/timetable', admitted, aged, rules: _gradesRules),
        isFalse,
      );
    },
  );

  test(
    'BP-INT-PROVIDER-001 FR-015 NOT_PROVEN (server-side denial of a direct '
    'invocation is backend-owned, and no provider SDK or provider destination '
    'exists in the native client; it proves only the closed catalogue and '
    'default-deny routes)',
    () async {
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      final queue = driftSyncQueue(db, legacyStorage: FakeSecureStorage());
      await queue.init();
      final gate = OfflineQueueGate(
        NativeOfflineBoundary.firstSchoolPortalV1,
        organizationId: () => 'org-a',
      );

      // A provider operation is not a record kind the catalogue knows, so the
      // gate refuses it before the queue is touched.
      for (final table in [
        'integrations',
        'integration_oauth_starts',
        'provider_credentials',
      ]) {
        expect(
          () => gate.admit(_providerOp(table)),
          throwsA(
            isA<OfflineQueueRefused>().having(
              (error) => error.reason,
              'reason',
              OfflineQueueRefusalReason.notInCatalogue,
            ),
          ),
          reason: table,
        );
      }
      // A catalogued operation is still not admitted by the V1 profile.
      expect(
        () => gate.admit(
          SyncOperation(
            id: 'file-op-1',
            type: SyncOperationType.create,
            table: 'file_uploads',
            entityId: 'file-1',
            data: const {'filePath': 'school-1/a.pdf'},
            tenantId: 'tenant-a',
            userId: 'u1',
            organizationId: 'org-a',
          ),
        ),
        throwsA(
          isA<OfflineQueueRefused>().having(
            (error) => error.reason,
            'reason',
            OfflineQueueRefusalReason.notAdmitted,
          ),
        ),
      );
      expect(await db.select(db.offlineOperationRecords).get(), isEmpty);

      // Direct discovery/route invocation: default deny, whatever a
      // projection or a deep link claims.
      final everything = _everything();
      for (final route in [
        '/integrations',
        '/integrations/google-classroom',
        '/settings/integrations',
        '/payments/mpesa',
      ]) {
        expect(
          isRouteAdmitted(route, everything, _ctx),
          isFalse,
          reason: route,
        );
      }
      expect(catalogueEntryFor('integration.oauth.start'), isNull);
      expect(
        nativeCatalogueOperationIds().where(
          (id) => id.contains('integration') || id.contains('provider'),
        ),
        isEmpty,
      );

      // Witness that the empty table is a refusal, not a broken harness: the
      // admitted catalogue operation does persist.
      final admittedOp = admitAllOfflineGate('org-a').admit(_attendanceOp());
      await queue.enqueue(admittedOp);
      final rows = await db.select(db.offlineOperationRecords).get();
      expect(rows, hasLength(1));
      expect(
        rows.single.catalogueOperationId,
        NativeCatalogueOperation.attendanceCommit,
      );
    },
  );

  test(
    'BP-INT-PROVIDER-001 FR-016 NOT_PROVEN (sandbox merchant, product '
    'version, currency and callback-contract checks are backend provider '
    'decisions; the native client sees only per-item ADMITTED flags and has '
    'no provider route to keep a second provider available on)',
    () {
      // The parser does separate items by their own release state: a blocked
      // provider operation never enters the admitted set while a second one
      // does. That is the only provider-level distinction the client makes.
      final projection = CapabilityProjectionParser.fromPages(
        [
          _page(
            items: [
              {
                'operation_id': 'payment.collection.mpesa',
                'release_state': 'ADMITTED',
              },
              {
                'operation_id': 'payment.collection.airtel',
                'release_state': 'BLOCKED',
              },
              {
                'operation_id': 'payment.payout.mpesa',
                'release_state': 'BLOCKED',
              },
            ],
          ),
        ],
        principal: _me,
        fetchedAtMs: 5000,
      );

      expect(projection.admittedOperationIds, {'payment.collection.mpesa'});
      // ... and nothing renders either provider: an integration path has no
      // rule at all and the payment paths fall under the prototype rule whose
      // operation id is never published, so "the second provider stays
      // available" has no client surface to be true on.
      for (final route in [
        '/integrations/provider/mpesa',
        '/integrations/provider/airtel',
        '/payments/mpesa',
        '/payments/airtel',
      ]) {
        expect(capabilityRuleFor(route)?.operationId, isNull, reason: route);
        expect(
          isRouteAdmitted(route, projection, _ctx),
          isFalse,
          reason: route,
        );
      }
    },
  );

  test(
    'BP-INT-PROVIDER-001 FR-017 NOT_PROVEN (SMS pricing/purpose gating and '
    'the separate admitted email contract are backend dispatch rules; the '
    'native client exposes no SMS or email dispatch operation at all)',
    () async {
      // The closed catalogue names one messaging operation and no channel
      // dispatch: there is no SMS or email operation to gate, price or block.
      expect(
        nativeCatalogueOperationIds().where(
          (id) =>
              id.contains('sms') ||
              id.contains('email') ||
              id.contains('dispatch'),
        ),
        isEmpty,
      );
      expect(catalogueEntryFor('sms.dispatch'), isNull);
      expect(catalogueEntryFor('email.dispatch'), isNull);
      expect(
        catalogueOperationIdOf(_messageOp()),
        NativeCatalogueOperation.messageSend,
      );

      // Even the catalogued messaging operation cannot be queued in V1, so
      // neither channel can act offline from this client.
      const v1 = NativeOfflineBoundary.firstSchoolPortalV1;
      expect(
        v1.stateOf(NativeCatalogueOperation.messageSend, online: false),
        NativeOperationState.absent,
      );
      expect(
        () => OfflineQueueGate(
          v1,
          organizationId: () => 'org-a',
        ).admit(_messageOp()),
        throwsA(
          isA<OfflineQueueRefused>().having(
            (error) => error.reason,
            'reason',
            OfflineQueueRefusalReason.notAdmitted,
          ),
        ),
      );
    },
  );

  test(
    'BP-INT-PROVIDER-001 FR-018 NOT_PROVEN (merchant/account, currency and '
    'refund-reconciliation authority are backend operation proofs; the client '
    'can only refuse to queue any provider effect)',
    () {
      expect(paymentSettlementOperationId, 'payment.settlement.initiate');

      // V1 does not admit the settlement operation at all.
      const v1 = NativeOfflineBoundary.firstSchoolPortalV1;
      expect(
        v1.stateOf(paymentSettlementOperationId, online: true),
        NativeOperationState.absent,
      );
      expect(v1.mayQueue(paymentSettlementOperationId), isFalse);

      // Even a hypothetical profile that names it can never let a provider
      // effect queue offline or survive a disconnect as local work.
      final providerBoundary = NativeOfflineBoundary(
        profileId: 'TEST_PROVIDER_EFFECT',
        operations: const [
          NativeAdmittedOperation(
            catalogueOperationId: paymentSettlementOperationId,
            offline: true,
            effectfulProvider: true,
          ),
        ],
        envelopes: [testEnvelopeFor(paymentSettlementOperationId)],
      );
      expect(providerBoundary.mayQueue(paymentSettlementOperationId), isFalse);
      expect(
        providerBoundary.availabilityOffline(
          paymentSettlementOperationId,
          now: DateTime.utc(2030),
          preloadedAt: DateTime.utc(2030),
          revoked: false,
        ),
        OfflineAvailability.explicitOffline,
      );

      // No money brand opens a route: a deep link stays on the explanation
      // screen even with every provider id the projection could name.
      final target = capabilityRedirect(
        Uri.parse('/payments/initiate'),
        _everything(),
        _ctx,
      );
      expect(Uri.parse(target!).path, capabilityUnavailableRoute);
      expect(Uri.parse(target).queryParameters['reason'], 'not_admitted');
    },
  );

  test(
    'BP-INT-PROVIDER-001 FR-019 NOT_PROVEN (no native integrations settings '
    'surface or candidate-status projection exists in lib, so a named '
    'provider cannot be shown as a candidate; the route has no capability '
    'rule and is denied)',
    () {
      final everything = _everything();
      // Discovery keeps only ungated destinations: a provider settings entry
      // is filtered out even though the projection lists its operation id.
      final kept = admittedDestinations<String>(
        [
          '/home',
          '/settings/integrations',
          '/settings/integrations/provider/mpesa',
        ],
        everything,
        _ctx,
        routeOf: (destination) => destination,
      );
      expect(kept, ['/home']);
      expect(capabilityRuleFor('/settings/integrations'), isNull);
      expect(
        isRouteAdmitted(
          '/settings/integrations/provider/mpesa',
          everything,
          _ctx,
        ),
        isFalse,
      );
    },
  );

  test(
    'BP-INT-PROVIDER-001 FR-020 NOT_PROVEN (account, currency, signing-key '
    'and API-version invalidation is a backend provider-decision row; the '
    'native client stores no provider decision and can only re-read a '
    'freshly fetched projection)',
    () async {
      // Nothing is cached: the route follows the last fetched projection, so
      // a re-fetch that drops the id takes effect on the very next check.
      final before = _admitting({'grades.entry.record'});
      expect(
        isRouteAdmitted('/grades/entry', before, _ctx, rules: _gradesRules),
        isTrue,
      );
      const later =
          CapabilityContext(principal: _me, nowMs: 6000, maxAgeMs: 60000);
      final after = _admitting(const {}, fetchedAtMs: 6000);
      expect(
        isRouteAdmitted('/grades/entry', after, later, rules: _gradesRules),
        isFalse,
      );

      // The only durable native operation rows carry no provider, account,
      // currency, signing-key or API-version column to invalidate.
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      final queue = driftSyncQueue(db, legacyStorage: FakeSecureStorage());
      await queue.init();
      await queue.enqueue(admitAllOfflineGate('org-a').admit(_attendanceOp()));
      final rows = await db
          .customSelect('SELECT * FROM offline_operation_records')
          .get();
      expect(rows, hasLength(1));
      final columns = rows.single.data.keys.toSet();
      for (final forbidden in [
        'provider',
        'account_ref',
        'currency',
        'signing_key',
        'api_version',
        'decision_id',
      ]) {
        expect(columns, isNot(contains(forbidden)), reason: forbidden);
      }
      expect(columns, contains('catalogue_operation_id'));
    },
  );

  test(
    'BP-INT-PROVIDER-001 FR-021 NOT_PROVEN (no signed release-manifest '
    'enforcer exists while ADR-007 is proposed and the client has no ENABLED '
    'status it could set; an unavailable authority admits nothing)',
    () {
      // The only release states the client can represent; none is "enabled".
      expect(CapabilityReleaseState.values.map((state) => state.name).toSet(), {
        'admitted',
        'authorityUnavailable',
        'unavailable',
      });

      // A page whose release authority is unavailable admits nothing, even
      // though its items claim ADMITTED — a sandbox PASS or an installed SDK
      // has no client path to a usable operation.
      final projection = CapabilityProjectionParser.fromPages(
        [
          _page(
            releaseState: 'AUTHORITY_UNAVAILABLE',
            reasonCode: CapabilityReasonCodes.authorityUnavailable,
            items: [
              {
                'operation_id': 'payment.collection.mpesa',
                'release_state': 'ADMITTED',
              },
              {
                'operation_id': 'grades.entry.record',
                'release_state': 'ADMITTED',
              },
            ],
          ),
        ],
        principal: _me,
        fetchedAtMs: 5000,
      );
      expect(projection.admittedOperationIds, isEmpty);
      expect(
        projection.releaseState,
        CapabilityReleaseState.authorityUnavailable,
      );
      expect(
        isRouteAdmitted('/grades/entry', projection, _ctx, rules: _gradesRules),
        isFalse,
      );
      final target = capabilityRedirect(
        Uri.parse('/grades/entry'),
        projection,
        _ctx,
        rules: _gradesRules,
      );
      expect(Uri.parse(target!).path, capabilityUnavailableRoute);
      expect(
        Uri.parse(target).queryParameters['reason'],
        CapabilityReasonCodes.authorityUnavailable,
      );
    },
  );
}
