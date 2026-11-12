// Feature 53 US-53.2 (native half): auth screens choose error copy by
// failure code, never by message text.
import 'dart:io' show SocketException;

import 'package:brightpath/core/auth/auth_actions.dart';
import 'package:brightpath/features/auth/typed_failure_messages.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

DioException _envelope(int status, String code, {String? message}) {
  final options = RequestOptions(path: '/users/me/password-changed');
  return DioException(
    requestOptions: options,
    type: DioExceptionType.badResponse,
    response: Response(
      requestOptions: options,
      statusCode: status,
      data: {
        'success': false,
        'data': null,
        'error': {'code': code, 'message': message ?? 'server text'},
      },
    ),
  );
}

void main() {
  group('US-53.2 classifyAuthFailure', () {
    test('US-53.2 reads the backend envelope code', () {
      expect(
        classifyAuthFailure(_envelope(400, 'VALIDATION.FIELD_INVALID')),
        AuthFailureKind.validation,
      );
      expect(
        classifyAuthFailure(_envelope(429, 'TOO_MANY_REQUESTS')),
        AuthFailureKind.rateLimited,
      );
      expect(
        classifyAuthFailure(_envelope(403, 'MFA_REQUIRED')),
        AuthFailureKind.denied,
      );
    });

    test('US-53.2 reads the Supabase AuthException code', () {
      expect(
        classifyAuthFailure(
          const AuthException('x', code: 'weak_password', statusCode: '422'),
        ),
        AuthFailureKind.weakPassword,
      );
      expect(
        classifyAuthFailure(
          const AuthException('x', code: 'mfa_verification_failed'),
        ),
        AuthFailureKind.codeRejected,
      );
    });

    test('US-53.2 message text never changes the classification', () {
      expect(
        classifyAuthFailure(Exception('too many network invalid login')),
        AuthFailureKind.unknown,
      );
      expect(
        classifyAuthFailure(const SocketException('anything')),
        AuthFailureKind.offline,
      );
    });
  });

  group('US-53.2 authFailureMessage', () {
    test('US-53.2 never renders the server or provider message', () {
      final error = _envelope(
        400,
        'VALIDATION.FIELD_INVALID',
        message: 'password "hunter2" too short',
      );
      final text = authFailureMessage(error, AuthFailureContext.passwordChange);
      expect(text, isNot(contains('hunter2')));
      expect(text, 'Check the highlighted details and try again.');
    });

    test('US-53.2 sign-in stays identity-opaque except offline/throttle', () {
      expect(
        authFailureMessage(
          const AuthException('User is banned', code: 'user_banned'),
          AuthFailureContext.signIn,
        ),
        primaryAuthenticationFailureMessage,
      );
      expect(
        authFailureMessage(
          const SocketException('x'),
          AuthFailureContext.signIn,
        ),
        'No internet connection. Please check your network.',
      );
    });

    test('US-53.2 recovery never reveals whether the account exists', () {
      expect(
        authFailureMessage(
          const AuthException('User not found', code: 'user_not_found'),
          AuthFailureContext.passwordRecovery,
        ),
        'Could not send the reset email. Please try again.',
      );
    });

    test('US-53.2 MFA distinguishes a rejected code from an outage', () {
      expect(
        authFailureMessage(
          const AuthException('x', code: 'mfa_verification_failed'),
          AuthFailureContext.mfa,
        ),
        'That code was not accepted.',
      );
      expect(
        authFailureMessage(
          _envelope(503, 'SERVICE_UNAVAILABLE'),
          AuthFailureContext.mfa,
        ),
        'The service is temporarily unavailable. Try again shortly.',
      );
    });
  });
}
