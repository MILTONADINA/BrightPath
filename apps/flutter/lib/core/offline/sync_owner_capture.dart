import 'sync_owner_scope.dart';
export 'sync_owner_scope.dart';

typedef SyncIdentityProvider = String? Function();
const syncOwnerUnavailableMessage =
    'Your account and school are still loading. Please try again.';

/// Samples both ownership dimensions together before an asynchronous save.
SyncOwnerScope? captureSyncOwner(
  SyncIdentityProvider tenantIdProvider,
  SyncIdentityProvider userIdProvider,
) {
  try {
    return SyncOwnerScope.require(
      tenantId: tenantIdProvider(),
      userId: userIdProvider(),
    );
  } on SyncOwnerUnavailableException {
    return null;
  }
}
