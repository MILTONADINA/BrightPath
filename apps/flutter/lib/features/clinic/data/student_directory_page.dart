import 'student_option.dart';

class StudentDirectorySnapshotChanged implements Exception {
  const StudentDirectorySnapshotChanged();

  @override
  String toString() =>
      'Student directory changed while loading; retry the snapshot.';
}

typedef StudentDirectoryPage = ({
  List<StudentOption> students,
  int total,
  bool hasMore,
  String snapshotVersion,
});

StudentDirectoryPage parseStudentDirectoryPage(
  dynamic body, {
  required int requestedPage,
  required int requestedLimit,
}) {
  if (body is! Map || body['data'] is! List || body['meta'] is! Map) {
    throw const FormatException('invalid student directory envelope');
  }
  final meta = body['meta'] as Map;
  final total = meta['total'];
  final page = meta['page'];
  final limit = meta['limit'];
  final hasMore = meta['hasMore'];
  final snapshotVersion = meta['snapshotVersion'];
  if (total is! int ||
      total < 0 ||
      page != requestedPage ||
      limit != requestedLimit ||
      hasMore is! bool ||
      hasMore != (requestedPage * requestedLimit < total) ||
      snapshotVersion is! String ||
      !RegExp(r'^[a-f0-9]{64}$').hasMatch(snapshotVersion)) {
    throw const FormatException('invalid student directory pagination state');
  }

  final students = <StudentOption>[];
  final rows = body['data'] as List;
  if (rows.length > requestedLimit) {
    throw const FormatException('student directory page exceeds its limit');
  }
  for (final raw in rows) {
    if (raw is! Map<String, dynamic> || raw['current_status'] != 'active') {
      throw const FormatException('invalid active student directory row');
    }
    final student = StudentOption.fromJson(raw);
    if (student == null) {
      throw const FormatException('student directory row has no UUID');
    }
    students.add(student);
  }
  return (
    students: students,
    total: total,
    hasMore: hasMore,
    snapshotVersion: snapshotVersion,
  );
}
