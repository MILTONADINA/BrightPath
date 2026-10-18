final class SyncOwnerUnavailableException extends StateError {
  SyncOwnerUnavailableException()
      : super(
          'Session ownership is not ready. Your account and school may still '
          'be loading; please try again.',
        );
}

final class SyncOwnerScope {
  final String tenantId;
  final String userId;

  const SyncOwnerScope._({required this.tenantId, required this.userId});

  factory SyncOwnerScope.require({String? tenantId, String? userId}) {
    final tenant = tenantId?.trim() ?? '';
    final user = userId?.trim() ?? '';
    if (tenant.isEmpty || user.isEmpty) {
      throw SyncOwnerUnavailableException();
    }
    return SyncOwnerScope._(tenantId: tenant, userId: user);
  }
}
