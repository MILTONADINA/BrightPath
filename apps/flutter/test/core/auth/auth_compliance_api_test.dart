import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_compliance_api.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';

class _RecordingApi extends ApiClient {
  _RecordingApi() : super(storage: FakeSecureStorage());

  final posts = <({String path, dynamic data})>[];
  dynamic getBody;
  dynamic postBody;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async =>
      Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: getBody as T,
      );

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add((path: path, data: data));
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: postBody as T,
    );
  }
}

void main() {
  test('password rotation uses the guard-exempt self-service endpoint',
      () async {
    final api = _RecordingApi()
      ..postBody = <String, dynamic>{
        'success': true,
        'data': <String, dynamic>{},
      };
    await ApiAuthComplianceGateway(api)
        .changeRequiredPassword('StrongEnough1!');

    expect(api.posts, hasLength(1));
    expect(api.posts.single.path, '/users/me/password-changed');
    expect(api.posts.single.data, {'newPassword': 'StrongEnough1!'});
  });

  test('MFA enrollment retains QR, secret, and nonempty recovery codes',
      () async {
    final api = _RecordingApi()
      ..postBody = {
        'success': true,
        'data': {
          'secret': 'BASE32SECRET',
          'qrCode': 'data:image/png;base64,AA==',
          'backupCodes': ['one', 'two'],
        },
      };

    final enrollment =
        await ApiAuthComplianceGateway(api).beginMfaEnrollment('user-1');

    expect(enrollment.secret, 'BASE32SECRET');
    expect(enrollment.qrCode, startsWith('data:image/png'));
    expect(enrollment.backupCodes, isNotEmpty);
    expect(enrollment.backupCodes, ['one', 'two']);
    expect(api.posts.single.path, '/security/mfa/user-1/enable');
    expect(api.posts.single.data, {'method': 'totp'});
  });

  test('MFA verification sends the code and requires valid true', () async {
    final api = _RecordingApi()
      ..postBody = {
        'success': true,
        'data': {'valid': true},
      };

    final valid =
        await ApiAuthComplianceGateway(api).verifyMfa('user-1', '123456');

    expect(valid, isTrue);
    expect(api.posts.single.path, '/security/mfa/user-1/verify');
    expect(api.posts.single.data, {'code': '123456'});
  });
}
