import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';

typedef GeneratedGradeApiPost = Future<void> Function(
  String path,
  Object body,
);

/// Adapts the grade save service's existing flat JSON batches to the generated
/// OpenAPI model, then executes its generated endpoint through [api].
///
/// Deserialization is deliberately delegated to the generated serializer: the
/// app does not carry a second hand-written DTO definition that can drift from
/// the canonical backend contract.
GeneratedGradeApiPost generatedGradeApiPost(ApiClient api) {
  return (path, body) async {
    if (path != '/grades/bulk-upsert') {
      throw ArgumentError.value(path, 'path', 'unsupported grade write path');
    }
    if (body is! List) {
      throw ArgumentError.value(body, 'body', 'grade batch must be a list');
    }

    final grades = <CreateGradeDto>[];
    for (final row in body) {
      if (row is! Map<String, dynamic>) {
        throw ArgumentError.value(row, 'body', 'grade row must be an object');
      }
      final grade = standardSerializers.deserializeWith(
        CreateGradeDto.serializer,
        row,
      );
      if (grade == null) {
        throw ArgumentError.value(row, 'body', 'grade row did not deserialize');
      }
      grades.add(grade);
    }
    await api.bulkUpsertGrades(grades);
  };
}
