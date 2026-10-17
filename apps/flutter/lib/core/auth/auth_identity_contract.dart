/// True only when a backend identity response contains an object payload.
///
/// The canonical profile always contains an `id`. Accepting an empty envelope
/// would publish an authenticated session even though no identity was returned.
bool hasIdentityObjectPayload(Object? body) {
  if (body is! Map) return false;
  final Object? payload;
  if (body.containsKey('data') || body.containsKey('success')) {
    if (body['success'] != true || body['data'] is! Map) return false;
    payload = body['data'];
  } else {
    payload = body;
  }
  final id = (payload as Map)['id'];
  return id is String && id.trim().isNotEmpty;
}
