import '../models/grade_entry.dart';

/// Decodes one response page from `GET /grades/assessments/list`.
///
/// The canonical response is double-wrapped (`{success,data:{data,meta}}`),
/// while direct service fixtures use a bare list or `{data:[...]}`. Each
/// supported shape must resolve to a list; a wrong shape is a load error, not
/// proof that the tenant has no assessments.
List<AssessmentInfo> decodeGradeAssessmentPage(dynamic body) {
  final rawRows = _assessmentRows(body);
  return [
    for (var index = 0; index < rawRows.length; index++)
      _decodeAssessment(rawRows[index], index),
  ];
}

List<dynamic> _assessmentRows(dynamic body) {
  if (body is List) return body;
  final envelope = _jsonObject(body, 'assessment response');
  if (envelope.containsKey('success') && envelope['success'] != true) {
    throw const FormatException('Assessment response was not successful');
  }

  final firstData = envelope['data'];
  if (firstData is List) return firstData;
  final page = _jsonObject(firstData, 'assessment page');
  final rows = page['data'];
  if (rows is! List) {
    throw const FormatException('Assessment page data must be a list');
  }
  return rows;
}

AssessmentInfo _decodeAssessment(dynamic raw, int index) {
  final row = _jsonObject(raw, 'assessment row $index');
  return AssessmentInfo.fromJson(row);
}

Map<String, dynamic> _jsonObject(dynamic value, String label) {
  if (value is! Map) throw FormatException('$label must be an object');
  final result = <String, dynamic>{};
  for (final entry in value.entries) {
    if (entry.key is! String) {
      throw FormatException('$label contains a non-string key');
    }
    result[entry.key as String] = entry.value;
  }
  return result;
}
