import 'package:brightpath/core/auth/auth_identity_fallback.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('fresh authority prevents restoration of older cached roles', () {
    final offline = DioException(
      requestOptions: RequestOptions(path: '/organization/config'),
      type: DioExceptionType.connectionError,
    );
    expect(
      mayRestoreCachedIdentity(offline, liveAuthorityObserved: false),
      isTrue,
    );
    expect(
      mayRestoreCachedIdentity(offline, liveAuthorityObserved: true),
      isFalse,
    );
  });
}
