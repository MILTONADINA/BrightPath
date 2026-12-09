import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/dashboard/providers/dashboard_stats_decoder.dart';
import 'package:brightpath/features/dashboard/screens/home_screen.dart';
import 'package:brightpath/features/dashboard/screens/home_stat_cards.dart';

import '../../../helpers/fake_secure_storage.dart';

Map<String, dynamic> _stats() => {
      'totalStudents': 120,
      'activeStudents': 118,
      'totalStaff': 14,
      'totalClasses': 8,
      'attendanceRate': 93,
      'passRate': 81,
      'pendingInvites': 2,
    };

class _DashboardApi extends ApiClient {
  _DashboardApi(this.body) : super(storage: FakeSecureStorage());

  final dynamic body;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: body as T,
    );
  }
}

void main() {
  test('requires every canonical non-financial metric to be numeric', () {
    final missing = _stats()..remove('totalStudents');
    final wrongType = _stats()..['attendanceRate'] = '93';

    expect(
      () => decodeDashboardStats({'success': true, 'data': missing}),
      throwsFormatException,
    );
    expect(
      () => decodeDashboardStats({'success': true, 'data': wrongType}),
      throwsFormatException,
    );
  });

  test('accepts the complete backend response envelope', () {
    final decoded = decodeDashboardStats({
      'success': true,
      'data': {
        ..._stats(),
        'collectionRate': 76,
        'revenue': '90071992547409.93',
      },
    });

    expect(decoded['totalStudents'], 120);
    expect(decoded['collectionRate'], 76);
    expect(decoded['revenue'], '90071992547409.93');
  });

  test('rejects numeric and malformed dashboard revenue wire values', () {
    for (final revenue in <Object>[3200.50, '3200.5', '03.20']) {
      expect(
        () => decodeDashboardStats({
          'success': true,
          'data': {..._stats(), 'revenue': revenue},
        }),
        throwsFormatException,
      );
    }
  });

  test('null attendance is an unmeasured value and produces no zero tile', () {
    final decoded = decodeDashboardStats({
      'success': true,
      'data': {..._stats(), 'attendanceRate': null},
    });

    final tiles = buildHomeStats(decoded);
    expect(tiles.where((tile) => tile.title == 'Attendance'), isEmpty);
    expect(tiles.where((tile) => tile.value == '0%'), isEmpty);
  });

  testWidgets('malformed API stats reach retry UI instead of zero cards',
      (tester) async {
    final malformed = _stats()..['totalStudents'] = null;
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          apiClientProvider.overrideWithValue(
            _DashboardApi({'success': true, 'data': malformed}),
          ),
        ],
        child: const MaterialApp(home: HomeScreen()),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Failed to load dashboard'), findsOneWidget);
    expect(find.text('Retry'), findsOneWidget);
    expect(find.text('Students'), findsNothing);
    expect(find.text('0'), findsNothing);
    expect(find.text('0%'), findsNothing);
  });
}
