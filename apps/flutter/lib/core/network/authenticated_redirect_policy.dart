// ADR-012 section 4.6: redirect decisions for the authenticated NestJS
// transport. Pure: the caller supplies the request URI, method, response
// status, Location and the chain visited so far; the result is either a stop
// (the 3xx is returned to the caller unchanged) or the next request to issue.
// A follow is same-origin (re-issued with the Bearer) or foreign (re-issued
// bare by the follower). The comparison is exact-origin only.

/// Redirects one chain may follow before the 3xx is returned unchanged.
const int maxAuthenticatedRedirectHops = 5;

const _redirectStatuses = {301, 302, 303, 307, 308};

/// Exact origin: scheme, host and effective port are all equal. Never a
/// suffix or registrable-domain match. Userinfo is not part of the origin;
/// [decideAuthenticatedRedirect] refuses to treat userinfo as same-origin.
bool isSameOrigin(Uri a, Uri b) =>
    a.scheme == b.scheme &&
    a.host.toLowerCase() == b.host.toLowerCase() &&
    a.port == b.port;

sealed class RedirectStep {
  const RedirectStep();
}

final class RedirectStop extends RedirectStep {
  const RedirectStop(this.reason);

  final String reason;
}

final class RedirectFollow extends RedirectStep {
  const RedirectFollow({
    required this.uri,
    required this.method,
    required this.dropBody,
    required this.sameOrigin,
  });

  final Uri uri;
  final String method;
  final bool dropBody;

  /// True only when [uri] is the request's own origin; then the Bearer may be
  /// attached again. False means the follower must send it bare.
  final bool sameOrigin;
}

/// [chain] is the visited URIs, starting with the first request and ending
/// with [requestUri]. Method rules: 303 becomes GET without a body; for GET
/// and HEAD, 301/302/307/308 keep the method. Other methods are not redirected
/// except by 303, as dart:io applies them, so a POST 302/307 is returned.
RedirectStep decideAuthenticatedRedirect({
  required Uri requestUri,
  required String method,
  required int status,
  required String? location,
  required List<Uri> chain,
}) {
  if (!_redirectStatuses.contains(status)) {
    return const RedirectStop('not a redirect status');
  }
  if (location == null || location.trim().isEmpty) {
    return const RedirectStop('missing Location');
  }
  final Uri target;
  try {
    target = requestUri.resolveUri(Uri.parse(location.trim()));
  } on FormatException {
    return const RedirectStop('invalid Location');
  }
  if (target.scheme != 'http' && target.scheme != 'https') {
    return const RedirectStop('unsupported scheme');
  }
  if (chain.length - 1 >= maxAuthenticatedRedirectHops) {
    return const RedirectStop('hop limit reached');
  }
  if (chain.any((visited) => visited.toString() == target.toString())) {
    return const RedirectStop('redirect loop');
  }

  final upper = method.toUpperCase();
  final String followMethod;
  final bool dropBody;
  if (status == 303) {
    followMethod = 'GET';
    dropBody = true;
  } else if (upper == 'GET' || upper == 'HEAD') {
    followMethod = upper;
    dropBody = false;
  } else {
    return RedirectStop('$upper is not redirected with status $status');
  }

  return RedirectFollow(
    uri: target,
    method: followMethod,
    dropBody: dropBody,
    sameOrigin: target.userInfo.isEmpty && isSameOrigin(target, requestUri),
  );
}
