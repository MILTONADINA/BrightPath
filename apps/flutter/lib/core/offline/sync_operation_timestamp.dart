/// Captures one wall-clock value for a queued operation and its wire sentinel.
class SyncOperationTimestamp {
  const SyncOperationTimestamp._(this.millisecondsSinceEpoch);

  factory SyncOperationTimestamp.now() => SyncOperationTimestamp._(
        DateTime.now().millisecondsSinceEpoch,
      );

  final int millisecondsSinceEpoch;

  String get iso8601Utc => DateTime.fromMillisecondsSinceEpoch(
        millisecondsSinceEpoch,
        isUtc: true,
      ).toIso8601String();
}
