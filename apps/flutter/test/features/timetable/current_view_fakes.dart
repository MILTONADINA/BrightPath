// Shared fakes for the GET /timetables/current row tests (FR-013, FR-014,
// FR-016, US-89.6, US-89.7). Not a test file itself.

import 'package:brightpath/core/api/api_client.dart';
import 'package:dio/dio.dart';

import '../../helpers/fake_secure_storage.dart';

/// One canned answer: a response body, or an error to throw.
typedef CurrentViewAnswer = Object;

/// An [ApiClient] that answers `GET /timetables/current` from a queue and
/// records every path and query it was asked for. Never touches the network.
class CurrentViewApi extends ApiClient {
  CurrentViewApi(List<CurrentViewAnswer> answers)
    : _answers = List<CurrentViewAnswer>.of(answers),
      super(storage: FakeSecureStorage());

  final List<CurrentViewAnswer> _answers;
  final List<String> paths = [];
  final List<Map<String, dynamic>> queries = [];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    paths.add(path);
    queries.add(Map<String, dynamic>.of(queryParameters ?? const {}));
    if (_answers.isEmpty) {
      throw StateError('unexpected request $path $queryParameters');
    }
    final answer = _answers.removeAt(0);
    if (answer is Exception) throw answer;
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: answer as T,
    );
  }
}

/// A school-local slot as the view returns it.
Map<String, dynamic> currentSlot(
  int slotNo, {
  int day = 1,
  String start = '08:00',
  String end = '08:40',
  String? subjectName,
  String? roomName,
  bool dstAffected = false,
}) => <String, dynamic>{
  'slot_no': slotNo,
  'class_section_id': '00000000-0000-0000-0000-00000000000$slotNo',
  'subject_id': '10000000-0000-0000-0000-00000000000$slotNo',
  'local_day': day,
  'local_start': start,
  'local_end': end,
  'local_date_from': '2026-09-07',
  'local_date_to': '2026-12-11',
  'room_id': null,
  'staff_ids': <String>[],
  'dst_affected': dstAffected,
  if (subjectName != null) 'subject_name': subjectName,
  if (roomName != null) 'room_name': roomName,
};

/// The global `{success, data, meta}` envelope around one view page.
Map<String, dynamic> currentViewBody({
  String versionId = 'version-7',
  int versionNo = 7,
  String state = 'published',
  String timezone = 'Africa/Nairobi',
  String observedAt = '2026-11-12T08:00:00.000Z',
  String? publishedAt = '2026-11-01T06:00:00.000Z',
  int? custodyMinutes = 1440,
  int pointerVersion = 4,
  bool resyncRequired = false,
  List<Map<String, dynamic>>? slots,
  bool hasMore = false,
  int? nextCursor,
  String? withdrawalEffectiveAt,
  String? withdrawalNotice,
  List<String> dstDates = const <String>[],
}) => <String, dynamic>{
  'success': true,
  'data': <String, dynamic>{
    'version': <String, dynamic>{
      'id': versionId,
      'version_no': versionNo,
      'state': state,
      'period_id': 'period-1',
      'school_timezone': timezone,
    },
    'freshness': <String, dynamic>{
      'state': withdrawalEffectiveAt == null ? 'live' : 'withdrawal_scheduled',
      'observed_at': observedAt,
      'published_at': publishedAt,
      'custody_minutes': custodyMinutes,
      'custody_expires_at': null,
      'cache_expired': false,
      'withdrawal': withdrawalEffectiveAt == null
          ? null
          : <String, dynamic>{
              'effective_at': withdrawalEffectiveAt,
              'notice_message': withdrawalNotice,
            },
    },
    'resync': <String, dynamic>{
      'required': resyncRequired,
      'reason': resyncRequired ? 'cursor_gap' : null,
      'pointer_version': pointerVersion,
    },
    'labels': <String, dynamic>{'dst_transition_dates': dstDates},
    'slots': slots ?? <Map<String, dynamic>>[currentSlot(1)],
    'meta': <String, dynamic>{
      'limit': 100,
      'hasMore': hasMore,
      'nextCursor': nextCursor,
    },
  },
};

/// An authenticated server answer carrying a registered error code in the
/// backend error envelope.
DioException currentViewError(int status, String code) => DioException(
  requestOptions: RequestOptions(path: '/timetables/current'),
  type: DioExceptionType.badResponse,
  response: Response<dynamic>(
    requestOptions: RequestOptions(path: '/timetables/current'),
    statusCode: status,
    data: <String, dynamic>{
      'success': false,
      'data': null,
      'error': <String, dynamic>{'code': code, 'message': 'x'},
    },
  ),
);

/// No answer from the server at all (offline).
DioException currentViewOffline() => DioException(
  requestOptions: RequestOptions(path: '/timetables/current'),
  type: DioExceptionType.connectionError,
);
