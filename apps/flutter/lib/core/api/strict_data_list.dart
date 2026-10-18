/// Decodes a bare JSON list or the backend's `{data: [...]}` envelope.
///
/// A successful HTTP response with the wrong shape is not evidence of an empty
/// collection. Returning `[]` here made outages and contract drift look like
/// real "no fees", "no incidents", and similar business states.
List<Map<String, dynamic>> parseStrictDataList(
  Object? body, {
  required String responseName,
}) {
  final Object? value = body is Map ? body['data'] : body;
  if (value is! List) {
    throw FormatException('$responseName has no data list');
  }
  return [
    for (final row in value)
      if (row is Map && row.keys.every((key) => key is String))
        row.cast<String, dynamic>()
      else
        throw FormatException('$responseName contains an invalid row'),
  ];
}
