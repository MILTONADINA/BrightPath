import 'package:drift/drift.dart';

import '../domain/placement_log_draft.dart';
import '../domain/placement_log_state.dart';

/// Column order used by INSERT in the Drift store.
const String placementLogInsertColumns =
    'client_entry_id, operation_id, tenant_id, organization_id, owner_user_id, '
    'placement_id, device_id, device_sequence, entry_date, activities, '
    'skills_learned, week_number, content_digest, state, server_entry_id, '
    'server_version, last_error_code, created_at, updated_at';

List<Variable<Object>> placementLogInsertVariables(PlacementLogDraft d) => [
  Variable<String>(d.clientEntryId),
  Variable<String>(d.operationId),
  Variable<String>(d.tenantId),
  Variable<String>(d.organizationId),
  Variable<String>(d.ownerUserId),
  Variable<String>(d.placementId),
  Variable<String>(d.deviceId),
  Variable<int>(d.deviceSequence),
  Variable<String>(d.content.entryDate),
  Variable<String>(d.content.activities),
  Variable<String>(d.content.skillsLearned),
  Variable<int>(d.content.weekNumber),
  Variable<String>(d.contentDigest),
  Variable<String>(d.state.wire),
  Variable<String>(d.serverEntryId),
  Variable<int>(d.serverVersion),
  Variable<String>(d.lastErrorCode),
  Variable<DateTime>(d.createdAt),
  Variable<DateTime>(d.updatedAt),
];

PlacementLogDraft placementLogFromRow(QueryRow row) {
  return PlacementLogDraft(
    clientEntryId: row.read<String>('client_entry_id'),
    operationId: row.read<String>('operation_id'),
    tenantId: row.read<String>('tenant_id'),
    organizationId: row.read<String>('organization_id'),
    ownerUserId: row.read<String>('owner_user_id'),
    placementId: row.read<String>('placement_id'),
    deviceId: row.read<String>('device_id'),
    deviceSequence: row.read<int>('device_sequence'),
    content: PlacementLogContent(
      entryDate: row.read<String>('entry_date'),
      activities: row.read<String>('activities'),
      skillsLearned: row.readNullable<String>('skills_learned'),
      weekNumber: row.readNullable<int>('week_number'),
    ),
    contentDigest: row.read<String>('content_digest'),
    state: PlacementLogState.fromWire(row.read<String>('state')),
    serverEntryId: row.readNullable<String>('server_entry_id'),
    serverVersion: row.readNullable<int>('server_version'),
    lastErrorCode: row.readNullable<String>('last_error_code'),
    createdAt: row.read<DateTime>('created_at'),
    updatedAt: row.read<DateTime>('updated_at'),
  );
}

/// Owner predicate shared by every statement; always all three columns.
const String placementLogOwnerWhere =
    'tenant_id = ? AND organization_id = ? AND owner_user_id = ?';

List<Variable<Object>> placementLogOwnerVariables(PlacementLogOwner o) => [
  Variable<String>(o.tenantId),
  Variable<String>(o.organizationId),
  Variable<String>(o.userId),
];
