// Credited client proofs for BP-BLUEPRINT-0011-001, BP-LEGAL-001 and
// BP-OPS-READINESS-001 (feature 26). One title per row. These guarantees are
// enforced on the server; the device must (a) never queue a record that is not
// bound to one owner, tenant and school, (b) refuse any operation the release
// profile has not admitted while leaving admitted ones available, and (c) never
// present an unproved build as release eligible.
import 'package:brightpath/core/api/error_envelope_contract.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/offline_admission_fixtures.dart';

SyncOperation _attendance({String user = 'teacher-a', String tenant = 'tenant-a'}) => SyncPayloads.attendanceOp(
      classId: 'class-1',
      date: '2026-11-12',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: tenant,
      userId: user,
    );

OfflineQueueRefusalReason? _refusal(void Function() body) {
  try {
    body();
  } on OfflineQueueRefused catch (e) {
    return e.reason;
  }
  return null;
}

void main() {
  final admitted = admitOnly(NativeCatalogueOperation.attendanceCommit);

  group('BP-BLUEPRINT-0011-001 client', () {
    test(
      'BP-BLUEPRINT-0011-001 FR-005: a queued record is bound to owner, tenant and leaf school and an unbound record is refused before anything is saved',
      () {
        final gate = OfflineQueueGate(admitted, organizationId: () => 'org-a');
        final bound = gate.admit(_attendance());
        expect(bound.tenantId, 'tenant-a');
        expect(bound.userId, 'teacher-a');
        expect(bound.organizationId, 'org-a');
        expect(_refusal(() => OfflineQueueGate(admitted).admit(_attendance())), OfflineQueueRefusalReason.unboundScope);
        expect(
          _refusal(() => gate.admit(_attendance(user: ''))),
          OfflineQueueRefusalReason.unboundScope,
        );
        expect(
          _refusal(() => gate.admit(_attendance(tenant: ' '))),
          OfflineQueueRefusalReason.unboundScope,
        );
      },
    );

    test(
      'BP-BLUEPRINT-0011-001 FR-006: a record kind outside the closed catalogue is refused like an unclassified global query',
      () {
        final gate = OfflineQueueGate(admitAllCatalogueBoundary, organizationId: () => 'org-a');
        final arbitrary = SyncOperation(
          id: 'op-x',
          type: SyncOperationType.create,
          table: 'api/v1/anything',
          entityId: 'x',
          data: const {},
          tenantId: 'tenant-a',
          userId: 'teacher-a',
        );
        expect(_refusal(() => gate.admit(arbitrary)), OfflineQueueRefusalReason.notInCatalogue);
        expect(catalogueOperationIdOf(arbitrary), isNull);
      },
    );

    test(
      'BP-BLUEPRINT-0011-001 US-26.4: each admitted operation carries one tenant and school and a refusal names only a reason class',
      () {
        final gate = OfflineQueueGate(admitted, organizationId: () => 'org-a');
        final a = gate.admit(_attendance(tenant: 'tenant-a'));
        final b = gate.admit(_attendance(tenant: 'tenant-b'));
        expect(a.tenantId, isNot(b.tenantId));
        final refusal = OfflineQueueRefused(OfflineQueueRefusalReason.unboundScope);
        expect(refusal.message, isNot(contains('tenant')));
        expect(refusal.message, isNot(contains('org-a')));
      },
    );
  });

  group('BP-LEGAL-001 client', () {
    test(
      'BP-LEGAL-001 FR-019: with no approved profile value nothing enables and an empty value is the pending-ADR disabled state',
      () {
        expect(approvedNativeCustodyProfiles, isEmpty);
        final d = NativeCustodyActivation.evaluate(profileValue: '  ', debugBuild: false);
        expect(d.decision, NativeCustodyDecision.disabledPendingAdr);
        expect(d.enabled, isFalse);
      },
    );

    test(
      'BP-LEGAL-001 FR-020: an unapproved profile or unadmitted operation is refused while an admitted unrelated operation stays available',
      () {
        final unknown = NativeCustodyActivation.evaluate(profileValue: 'SANDBOX_ONLY', debugBuild: false);
        expect(unknown.decision, NativeCustodyDecision.disabledUnapprovedProfile);
        final gate = OfflineQueueGate(admitted, organizationId: () => 'org-a');
        expect(gate.admit(_attendance()).organizationId, 'org-a');
        expect(
          _refusal(() => gate.requireAdmitted(NativeCatalogueOperation.messageSend)),
          OfflineQueueRefusalReason.notAdmitted,
        );
      },
    );

    test(
      'BP-LEGAL-001 FR-021: an approved-looking profile string does not enable custody unless it is in the reviewed approved set',
      () {
        final guessed = NativeCustodyActivation.evaluate(profileValue: 'GDPR', debugBuild: false);
        expect(guessed.enabled, isFalse);
        final approved = NativeCustodyActivation.evaluate(
          profileValue: 'ZZ_APPROVED',
          debugBuild: false,
          approvedProfiles: const {'ZZ_APPROVED'},
        );
        expect(approved.enabled, isTrue);
        expect(approved.releaseEligible, isTrue);
      },
    );
  });

  group('BP-OPS-READINESS-001 client', () {
    test(
      'BP-OPS-READINESS-001 FR-024: the release profile names the exact enabled set and installing the app admits no offline operation',
      () {
        const v1 = NativeOfflineBoundary.firstSchoolPortalV1;
        expect(v1.profileId, 'FIRST_SCHOOL_PORTAL_V1');
        expect(v1.offlineOperationIds(), isEmpty);
      },
    );

    test(
      'BP-OPS-READINESS-001 FR-025: a local development opt-in is never release evidence',
      () {
        final dev = NativeCustodyActivation.evaluate(
          profileValue: '',
          debugBuild: true,
          unprovedDevelopmentOptIn: true,
        );
        expect(dev.enabled, isTrue);
        expect(dev.releaseEligible, isFalse);
        final release = NativeCustodyActivation.evaluate(
          profileValue: '',
          debugBuild: false,
          unprovedDevelopmentOptIn: true,
        );
        expect(release.enabled, isFalse);
      },
    );

    test(
      'BP-OPS-READINESS-001 FR-026: proxy HTML or a missing body becomes a typed unavailable outcome with no body retained',
      () {
        final proxy = decodeErrorResponse(status: 502, contentType: 'text/html', body: '<html>secret-page</html>');
        expect(proxy.kind, ErrorOutcomeKind.nonJson);
        expect(proxy.transition, ClientTransition.unavailable);
        expect(proxy.safeSummary, isNot(contains('secret-page')));
      },
    );

    test(
      'BP-OPS-READINESS-001 US-26.8: readiness is never inferred from a green component, so an unproved build stays disabled and not release eligible',
      () {
        expect(NativeCustodyActivation.disabled.enabled, isFalse);
        expect(NativeCustodyActivation.disabled.releaseEligible, isFalse);
        expect(NativeCustodyActivation.current.releaseEligible, isFalse);
      },
    );
  });
}
