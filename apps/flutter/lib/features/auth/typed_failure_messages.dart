import 'dart:async' show TimeoutException;
import 'dart:io' show SocketException;

import 'package:dio/dio.dart';
import 'package:supabase_flutter/supabase_flutter.dart'
    show AuthException, AuthRetryableFetchException;

import '../../core/auth/auth_actions.dart'
    show primaryAuthenticationFailureMessage;
import '../../core/auth/native_unbound_session.dart'
    show NativeSignInIncomplete, nativeSignInIncompleteMessage;

/// Feature 53 US-53.2 (native half): auth screens choose their error copy from
/// a failure CODE (backend envelope `error.code`, Supabase `AuthException.code`
/// or the transport failure type), never from message text, so provider or
/// server wording, rejected values and stack text are never shown.
enum AuthFailureKind {
  validation,
  invalidCredentials,
  unauthenticated,
  denied,
  rateLimited,
  offline,
  unavailable,
  weakPassword,
  codeRejected,
  unknown,
}

/// Which screen is asking; sign-in stays identity-opaque whatever the code.
enum AuthFailureContext { signIn, passwordRecovery, mfa, passwordChange }

const _providerCodes = <String, AuthFailureKind>{
  'invalid_credentials': AuthFailureKind.invalidCredentials,
  'over_email_send_rate_limit': AuthFailureKind.rateLimited,
  'over_request_rate_limit': AuthFailureKind.rateLimited,
  'over_sms_send_rate_limit': AuthFailureKind.rateLimited,
  'weak_password': AuthFailureKind.weakPassword,
  'same_password': AuthFailureKind.weakPassword,
  'mfa_verification_failed': AuthFailureKind.codeRejected,
  'mfa_challenge_expired': AuthFailureKind.codeRejected,
  'session_expired': AuthFailureKind.unauthenticated,
  'session_not_found': AuthFailureKind.unauthenticated,
  'refresh_token_not_found': AuthFailureKind.unauthenticated,
  'validation_failed': AuthFailureKind.validation,
  'email_address_invalid': AuthFailureKind.validation,
};

const _backendCodes = <String, AuthFailureKind>{
  'BAD_REQUEST': AuthFailureKind.validation,
  'UNAUTHORIZED': AuthFailureKind.unauthenticated,
  'FORBIDDEN': AuthFailureKind.denied,
  'MFA_REQUIRED': AuthFailureKind.denied,
  'TOO_MANY_REQUESTS': AuthFailureKind.rateLimited,
  'SERVICE_UNAVAILABLE': AuthFailureKind.unavailable,
  'BAD_GATEWAY': AuthFailureKind.unavailable,
  'INTERNAL_SERVER_ERROR': AuthFailureKind.unavailable,
};

const _messages = <AuthFailureKind, String>{
  AuthFailureKind.validation: 'Check the highlighted details and try again.',
  AuthFailureKind.invalidCredentials: primaryAuthenticationFailureMessage,
  AuthFailureKind.unauthenticated: 'Your session has ended. Sign in again.',
  AuthFailureKind.denied: 'This action is not allowed for your account.',
  AuthFailureKind.rateLimited: 'Too many attempts. Please wait and try again.',
  AuthFailureKind.offline: 'No internet connection. Please check your network.',
  AuthFailureKind.unavailable:
      'The service is temporarily unavailable. Try again shortly.',
  AuthFailureKind.weakPassword:
      'Choose a stronger password that you have not used before.',
  AuthFailureKind.codeRejected: 'That code was not accepted.',
  AuthFailureKind.unknown: 'Something went wrong. Please try again.',
};

/// The stable failure code carried by [error], or null when it has none.
String? authFailureCode(Object error) {
  if (error is AuthException) return error.code;
  if (error is DioException) {
    final data = error.response?.data;
    if (data is Map && data['error'] is Map) {
      final code = (data['error'] as Map)['code'];
      return code is String ? code : null;
    }
  }
  return null;
}

int? _statusOf(Object error) {
  if (error is DioException) return error.response?.statusCode;
  if (error is AuthException) return int.tryParse(error.statusCode ?? '');
  return null;
}

bool _isTransportFailure(Object error) {
  if (error is AuthRetryableFetchException) return true;
  if (error is SocketException || error is TimeoutException) return true;
  if (error is DioException) {
    return switch (error.type) {
      DioExceptionType.connectionError ||
      DioExceptionType.connectionTimeout ||
      DioExceptionType.sendTimeout ||
      DioExceptionType.receiveTimeout => true,
      _ => false,
    };
  }
  return false;
}

/// Classify by code first, then HTTP status, then transport type.
AuthFailureKind classifyAuthFailure(Object error) {
  if (_isTransportFailure(error)) return AuthFailureKind.offline;
  final code = authFailureCode(error);
  if (code != null) {
    if (code.startsWith('VALIDATION.')) return AuthFailureKind.validation;
    final known = _providerCodes[code] ?? _backendCodes[code];
    if (known != null) return known;
  }
  final status = _statusOf(error);
  if (status == null) return AuthFailureKind.unknown;
  if (status == 401) return AuthFailureKind.unauthenticated;
  if (status == 403) return AuthFailureKind.denied;
  if (status == 429) return AuthFailureKind.rateLimited;
  if (status == 400 || status == 422) return AuthFailureKind.validation;
  if (status >= 500) return AuthFailureKind.unavailable;
  return AuthFailureKind.unknown;
}

/// User-safe copy for [error] on the screen named by [context].
String authFailureMessage(Object error, AuthFailureContext context) {
  // Draft amendment A2: a sign-in undone by a failed bind is retryable.
  if (error is NativeSignInIncomplete) return nativeSignInIncompleteMessage;
  final kind = classifyAuthFailure(error);
  switch (context) {
    case AuthFailureContext.signIn:
      // Identity-opaque: only connectivity and throttling are distinguished.
      return kind == AuthFailureKind.offline ||
              kind == AuthFailureKind.rateLimited
          ? _messages[kind]!
          : primaryAuthenticationFailureMessage;
    case AuthFailureContext.passwordRecovery:
      // Never reveal whether the account exists.
      return kind == AuthFailureKind.offline ||
              kind == AuthFailureKind.rateLimited
          ? _messages[kind]!
          : 'Could not send the reset email. Please try again.';
    case AuthFailureContext.mfa:
    case AuthFailureContext.passwordChange:
      return _messages[kind]!;
  }
}
