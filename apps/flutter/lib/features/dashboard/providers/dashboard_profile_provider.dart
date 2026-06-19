import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';

/// The current user's display name + email, sourced from the real backend
/// profile (`GET /users/me/profile`) with a Supabase-session fallback.
///
/// No fake names: when no profile name is available we fall back to the
/// authenticated email's local part, and finally to an empty name so the
/// greeting renders as a plain "Good morning".
class DashboardProfile {
  final String? fullName;
  final String? email;

  const DashboardProfile({this.fullName, this.email});

  /// A non-fake greeting suffix. Prefers the real full name, then the email's
  /// local part (e.g. "amina" from "amina@school.com"), else empty.
  String get greetingName {
    final name = fullName?.trim();
    if (name != null && name.isNotEmpty) return name;
    final mail = email?.trim();
    if (mail != null && mail.contains('@')) return mail.split('@').first;
    return '';
  }
}

/// Fetches the signed-in user's profile from the backend. Falls back to the
/// Supabase session email/metadata so the greeting still personalises offline
/// or before the profile call returns.
final dashboardProfileProvider =
    FutureProvider.autoDispose<DashboardProfile>((ref) async {
  final auth = ref.watch(authProvider);
  final sessionEmail = auth.user?.email;
  final metaName = (auth.user?.userMetadata?['full_name'] as String?)?.trim();

  try {
    final api = ref.read(apiClientProvider);
    final response = await api.get<dynamic>('/users/me/profile');
    // Unwrap the backend {success,data,meta} envelope; without this the
    // greeting read name/email off the wrapper and silently fell back to the
    // Supabase session metadata.
    final body = response.data;
    final data = (body is Map && body['data'] is Map) ? body['data'] : body;
    if (data is Map) {
      return DashboardProfile(
        fullName: (data['full_name'] as String?)?.trim().isNotEmpty == true
            ? (data['full_name'] as String).trim()
            : metaName,
        email: (data['email'] as String?) ?? sessionEmail,
      );
    }
  } catch (_) {
    // Network/parse failure — fall through to the session-only profile.
  }
  return DashboardProfile(fullName: metaName, email: sessionEmail);
});
