/// Canonical production API endpoint used when no build-time override exists.
const String productionApiBaseUrl =
    'https://brightpath-backend-delta.vercel.app/api/v1';

/// Returns the configured BrightPath API base URL after enforcing transport
/// trust preconditions.
///
/// A local or staging endpoint is allowed, but it must use HTTPS with a
/// certificate accepted by the platform trust store. Development builds do not
/// get a weaker transport policy than release builds.
String configuredApiBaseUrl() {
  const buildValue = String.fromEnvironment('API_BASE_URL');
  final value = buildValue.isEmpty ? productionApiBaseUrl : buildValue;
  return requireTrustedHttpsEndpoint(value);
}

/// Validates an API endpoint without making a network request.
///
/// User information, queries and fragments are configuration mistakes at an
/// API base boundary and are rejected along with non-HTTPS or malformed URLs.
String requireTrustedHttpsEndpoint(String value) {
  if (value != value.trim() || value.runes.any((rune) => rune < 0x20)) {
    throw StateError('API_BASE_URL contains whitespace or control characters.');
  }

  final uri = Uri.tryParse(value);
  if (uri == null ||
      !uri.isAbsolute ||
      uri.scheme != 'https' ||
      uri.host.isEmpty ||
      uri.userInfo.isNotEmpty ||
      uri.hasQuery ||
      uri.hasFragment) {
    throw StateError(
      'API_BASE_URL must be an absolute HTTPS URL without credentials, query, '
      'or fragment.',
    );
  }

  return value;
}
