import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/api_client.dart';

class MfaComplianceStatus {
  const MfaComplianceStatus({required this.enabled, required this.verified});

  final bool enabled;
  final bool verified;
}

class MfaEnrollment {
  const MfaEnrollment({
    required this.secret,
    required this.qrCode,
    required this.backupCodes,
  });

  final String secret;
  final String qrCode;
  final List<String> backupCodes;
}

abstract interface class AuthComplianceGateway {
  Future<void> changeRequiredPassword(String newPassword);
  Future<MfaComplianceStatus> loadMfaStatus();
  Future<MfaEnrollment> beginMfaEnrollment(String userId);
  Future<bool> verifyMfa(String userId, String code);
}

class ApiAuthComplianceGateway implements AuthComplianceGateway {
  const ApiAuthComplianceGateway(this._api);

  final ApiClient _api;

  @override
  Future<void> changeRequiredPassword(String newPassword) async {
    await _api.post<dynamic>(
      '/users/me/password-changed',
      data: {'newPassword': newPassword},
    );
  }

  @override
  Future<MfaComplianceStatus> loadMfaStatus() async {
    final response = await _api.get<dynamic>('/security/2fa/status');
    final data = _unwrap(response.data);
    if (data is! Map) {
      return const MfaComplianceStatus(enabled: false, verified: false);
    }
    return MfaComplianceStatus(
      enabled: data['enabled'] == true,
      verified: data['verified'] == true,
    );
  }

  @override
  Future<MfaEnrollment> beginMfaEnrollment(String userId) async {
    final response = await _api.post<dynamic>(
      '/security/mfa/$userId/enable',
      data: {'method': 'totp'},
    );
    final data = _unwrap(response.data);
    if (data is! Map ||
        data['secret'] is! String ||
        data['qrCode'] is! String ||
        data['backupCodes'] is! List) {
      throw const FormatException('Incomplete MFA enrollment response');
    }
    return MfaEnrollment(
      secret: data['secret'] as String,
      qrCode: data['qrCode'] as String,
      backupCodes:
          (data['backupCodes'] as List).map((code) => '$code').toList(),
    );
  }

  @override
  Future<bool> verifyMfa(String userId, String code) async {
    final response = await _api.post<dynamic>(
      '/security/mfa/$userId/verify',
      data: {'code': code},
    );
    final data = _unwrap(response.data);
    return data is Map && data['valid'] == true;
  }
}

dynamic _unwrap(dynamic body) {
  if (body is Map && body['success'] is bool) return body['data'];
  return body;
}

final authComplianceGatewayProvider = Provider<AuthComplianceGateway>((ref) {
  return ApiAuthComplianceGateway(ref.read(apiClientProvider));
});
