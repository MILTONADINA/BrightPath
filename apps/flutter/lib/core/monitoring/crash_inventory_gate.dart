/// Feature 83 - crash-diagnostic admission for the native app (FR-010,
/// FR-011, US-83.4; BP-CRASH-EVENT-001).
///
/// Mirrors the backend policy (`telemetry-inventory.helper.ts`,
/// `telemetry-release-manifest.ts`) without importing it: crash reporting is
/// admitted only by the CRASH inventory itself, approved (a version AND an
/// approval receipt reference, both compiled into the artifact) and with its
/// per-provider kill-switch key present. A DSN alone, or an approved
/// OPERATIONAL inventory, never admits crash payloads. Session replay has no
/// inventory in this release and is hard-off whatever is configured.
library;

import 'package:flutter/foundation.dart';

/// The four separately approved telemetry inventories (US-83.2).
enum TelemetryInventoryKind { operational, analytics, crash, replay }

/// Lifecycle of an inventory row; only [approved] with a receipt admits.
enum TelemetryInventoryStatus { draft, approved, revoked }

/// One inventory row of the release manifest (no secret is ever held here:
/// [killSwitchKey] is the NAME of the provider key whose removal kills it).
class TelemetryInventoryEntry {
  const TelemetryInventoryEntry({
    required this.kind,
    required this.version,
    required this.status,
    required this.approvalReceiptRef,
    required this.provider,
    required this.killSwitchKey,
    this.approvedFields = const [],
  });

  final TelemetryInventoryKind kind;
  final int version;
  final TelemetryInventoryStatus status;
  final String? approvalReceiptRef;
  final String provider;
  final String killSwitchKey;
  final List<String> approvedFields;

  bool get isApproved =>
      status == TelemetryInventoryStatus.approved &&
      version > 0 &&
      (approvalReceiptRef?.isNotEmpty ?? false);
}

/// The only provider and kill-switch key name the native crash path routes
/// to (same row as the backend manifest's CRASH entry).
const String crashProvider = 'sentry';
const String crashKillSwitchKey = 'SENTRY_DSN';

/// FR-010: the fields a crash diagnostic may carry; nothing else leaves.
const List<String> crashApprovedFields = [
  'exceptionClass',
  'frames',
  'routeTemplate',
  'releaseSha',
  'opaqueIds',
];

/// Build-time CRASH inventory inputs. Both stay empty unless the owner's
/// approval receipt (OWNER-TELEMETRY-001) is recorded for the build, so the
/// default artifact never collects crash payloads.
const String _crashInventoryVersion = String.fromEnvironment(
  'CRASH_INVENTORY_VERSION',
);
const String _crashInventoryReceipt = String.fromEnvironment(
  'CRASH_INVENTORY_APPROVAL_REF',
);

/// The CRASH row compiled into this artifact, or none when either input is
/// absent or malformed (deny by default).
List<TelemetryInventoryEntry> crashInventoriesFromDefines({
  String version = _crashInventoryVersion,
  String receipt = _crashInventoryReceipt,
}) {
  final v = int.tryParse(version.trim());
  if (v == null || v <= 0 || receipt.trim().isEmpty) return const [];
  return [
    TelemetryInventoryEntry(
      kind: TelemetryInventoryKind.crash,
      version: v,
      status: TelemetryInventoryStatus.approved,
      approvalReceiptRef: receipt.trim(),
      provider: crashProvider,
      killSwitchKey: crashKillSwitchKey,
      approvedFields: crashApprovedFields,
    ),
  ];
}

/// Why crash collection is, or is not, admitted. Codes mirror the backend.
enum CrashAdmissionCode {
  admitted('CRASH.INVENTORY.ADMITTED'),
  inventoryMissing('CRASH.INVENTORY.MISSING'),
  inventoryKilled('CRASH.INVENTORY.KILLED');

  const CrashAdmissionCode(this.wire);
  final String wire;
}

/// Outcome of [resolveCrashAdmission]. [replayAdmitted] is always false:
/// REPLAY is deliberately absent from the release manifest (list C).
class CrashInventoryAdmission {
  const CrashInventoryAdmission._(this.code, this.inventory);

  final CrashAdmissionCode code;
  final TelemetryInventoryEntry? inventory;

  bool get admitted => code == CrashAdmissionCode.admitted;
  bool get replayAdmitted => false;

  static const CrashInventoryAdmission missing = CrashInventoryAdmission._(
    CrashAdmissionCode.inventoryMissing,
    null,
  );

  /// Admitted fixture for tests of the enabled start-up path only.
  @visibleForTesting
  static const CrashInventoryAdmission admittedForTest =
      CrashInventoryAdmission._(CrashAdmissionCode.admitted, null);
  static const CrashInventoryAdmission killed = CrashInventoryAdmission._(
    CrashAdmissionCode.inventoryKilled,
    null,
  );
}

/// Provider key NAMES present in the artifact; values are never retained.
Set<String> presentCrashKeys({required String dsn}) =>
    dsn.trim().isEmpty ? <String>{} : {crashKillSwitchKey};

/// US-83.2 / FR-011: an inventory admits only its own kind and provider;
/// another kind's approval (OPERATIONAL above all) is never borrowed. The
/// latest approved CRASH version decides; its kill-switch key must be set.
CrashInventoryAdmission telemetryCrashAdmitted(
  List<TelemetryInventoryEntry> inventories,
  Set<String> presentKeys,
) {
  final own = inventories
      .where(
        (i) =>
            i.kind == TelemetryInventoryKind.crash &&
            i.provider == crashProvider &&
            i.isApproved,
      )
      .toList();
  if (own.isEmpty) return CrashInventoryAdmission.missing;
  final latest = own.reduce((a, b) => b.version > a.version ? b : a);
  if (!presentKeys.contains(latest.killSwitchKey)) {
    return CrashInventoryAdmission.killed;
  }
  return CrashInventoryAdmission._(CrashAdmissionCode.admitted, latest);
}

/// The admission the start-up path uses: compiled CRASH inventory plus the
/// DSN key. [inventories] is injectable for tests.
CrashInventoryAdmission resolveCrashAdmission({
  required String dsn,
  List<TelemetryInventoryEntry>? inventories,
}) =>
    telemetryCrashAdmitted(
      inventories ?? crashInventoriesFromDefines(),
      presentCrashKeys(dsn: dsn),
    );

/// FR-011: replay is never admitted by any inventory in this release.
bool replayAdmitted(List<TelemetryInventoryEntry> inventories) => false;

/// Log line for a DSN that is present without an admitted CRASH inventory.
const String crashInventoryDisabledMessage =
    '[SentryService] SENTRY_DSN is set but the CRASH telemetry inventory is '
    'not approved for this build (CRASH.INVENTORY.MISSING: set '
    'CRASH_INVENTORY_VERSION and CRASH_INVENTORY_APPROVAL_REF) - crash '
    'reporting and replay are DISABLED.';
