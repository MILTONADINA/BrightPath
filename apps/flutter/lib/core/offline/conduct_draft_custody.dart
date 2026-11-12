import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_offline_wipe.dart';
import '../database/daos/conduct_drafts_dao.dart';
import '../database/database_provider.dart';
import 'conduct_draft_key_store.dart';

export '../auth/auth_offline_wipe.dart' show wipeOfflineData;

/// Sealed conduct drafts (FR-018), reached only through the partition DAO.
final conductDraftsDaoProvider = Provider<ConductDraftsDao>(
  (ref) => ref.watch(appDatabaseProvider).conductDraftsDao,
);

/// Purges conduct drafts AND their keys (FR-018, US-60.8).
///
/// [keepPrincipalId] null (logout, revocation, custody change, device loss)
/// removes everything; a principal id (user switch) keeps only that
/// principal's partitions. Drafts and keys are purged independently, so a
/// failure on one side still removes the other: ciphertext without its key
/// cannot be opened, and a key without ciphertext protects nothing.
Future<void> purgeConductDraftCustody(
  Ref ref, {
  String? keepPrincipalId,
}) async {
  try {
    await ref
        .read(conductDraftsDaoProvider)
        .deleteAllExceptPrincipal(keepPrincipalId);
  } catch (e) {
    debugPrint('[Conduct] Draft purge failed (non-fatal): $e');
  }
  try {
    final keys = ref.read(conductDraftKeyStoreProvider);
    for (final partition in await keys.partitionKeys()) {
      if (keepPrincipalId != null &&
          conductPartitionPrincipal(partition) == keepPrincipalId) {
        continue;
      }
      await keys.delete(partition);
    }
  } catch (e) {
    debugPrint('[Conduct] Draft key purge failed (non-fatal): $e');
  }
}

/// User switch (FR-018): a different principal never inherits conduct drafts
/// or keys; only [principalId]'s own partitions remain.
Future<void> purgeConductDraftsOfOthers(Ref ref, String principalId) =>
    purgeConductDraftCustody(ref, keepPrincipalId: principalId);

/// Cached-read wipe plus the full conduct draft custody purge. The generic
/// wipe keeps the owner-fenced sync queue unless [purgeOwnerQueue] (logout,
/// f27 FR-005); conduct drafts are not in it.
Future<void> wipeOfflineDataAndConductDrafts(
  Ref ref, {
  bool purgeOwnerQueue = false,
}) async {
  await wipeOfflineData(ref, purgeOwnerQueue: purgeOwnerQueue);
  await purgeConductDraftCustody(ref);
}
