import 'package:dio/dio.dart';

enum AuthComplianceRequirement { none, passwordChange, mfa }

AuthComplianceRequirement? complianceRequirementFromError(Object error) {
  if (error is! DioException || error.response?.statusCode != 403) return null;
  final code = _findErrorCode(error.response?.data);
  return switch (code) {
    'FORCE_PASSWORD_CHANGE' => AuthComplianceRequirement.passwordChange,
    'MFA_REQUIRED' => AuthComplianceRequirement.mfa,
    _ => null,
  };
}

String? _findErrorCode(dynamic value) {
  if (value is! Map) return null;
  final code = value['code'];
  if (code is String) return code;
  return _findErrorCode(value['data']) ?? _findErrorCode(value['error']);
}
