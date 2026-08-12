import 'package:dio/dio.dart';

/// Whether a fresh-token retry carries explicit evidence that the local
/// identity must be destroyed. A generic 401 is deliberately insufficient:
/// backend profile/session verification outages currently fail closed as 401
/// too, even though Supabase can still refresh a legitimate user's token.
bool isConfirmedIdentityRevocation(Response<dynamic>? response) {
  if (response?.statusCode != 401) return false;
  final body = response?.data;
  if (body is! Map) return false;

  final nested = body['error'];
  final error = nested is Map ? nested : body;
  final message = error['message'];
  if (message is! String) return false;
  return _terminalMessages.any(
    (terminal) => message == terminal || message.startsWith('$terminal '),
  );
}

// These are the explicit identity decisions currently emitted by
// SupabaseStrategy. Do not add the generic UNAUTHORIZED code or the
// "Unable to verify account" outage message here.
const _terminalMessages = <String>{
  'Account is not active. Please contact your administrator.',
  'Account is locked due to too many failed login attempts.',
  'This session has been signed out. Please sign in again.',
};
