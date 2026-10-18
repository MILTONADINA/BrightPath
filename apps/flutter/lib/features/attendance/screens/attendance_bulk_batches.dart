/// Backend `BulkMarkAttendanceDto.studentIds` is capped by
/// `@ArrayMaxSize(100)`. Keep the client boundary explicit so a large status
/// group is split without changing its ordering or dropping its tail.
const attendanceBulkBatchSize = 100;

Iterable<List<T>> attendanceBulkBatches<T>(List<T> values) sync* {
  for (var start = 0; start < values.length; start += attendanceBulkBatchSize) {
    final end = (start + attendanceBulkBatchSize).clamp(0, values.length);
    yield values.sublist(start, end);
  }
}
