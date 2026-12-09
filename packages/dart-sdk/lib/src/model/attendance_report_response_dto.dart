//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/attendance_student_stat_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attendance_report_response_dto.g.dart';

/// AttendanceReportResponseDto
///
/// Properties:
/// * [totalStudents]
/// * [totalRecords]
/// * [presentCount]
/// * [absentCount]
/// * [lateCount]
/// * [attendanceRate] - Present percentage, fixed to one decimal place
/// * [studentStats]
/// * [profileMap] - Tenant-verified profile names keyed by profile UUID
@BuiltValue()
abstract class AttendanceReportResponseDto
    implements
        Built<AttendanceReportResponseDto, AttendanceReportResponseDtoBuilder> {
  @BuiltValueField(wireName: r'totalStudents')
  num get totalStudents;

  @BuiltValueField(wireName: r'totalRecords')
  num get totalRecords;

  @BuiltValueField(wireName: r'presentCount')
  num get presentCount;

  @BuiltValueField(wireName: r'absentCount')
  num get absentCount;

  @BuiltValueField(wireName: r'lateCount')
  num get lateCount;

  /// Present percentage, fixed to one decimal place
  @BuiltValueField(wireName: r'attendanceRate')
  String get attendanceRate;

  @BuiltValueField(wireName: r'studentStats')
  BuiltList<AttendanceStudentStatDto> get studentStats;

  /// Tenant-verified profile names keyed by profile UUID
  @BuiltValueField(wireName: r'profileMap')
  BuiltMap<String, String> get profileMap;

  AttendanceReportResponseDto._();

  factory AttendanceReportResponseDto([
    void updates(AttendanceReportResponseDtoBuilder b),
  ]) = _$AttendanceReportResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttendanceReportResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttendanceReportResponseDto> get serializer =>
      _$AttendanceReportResponseDtoSerializer();
}

class _$AttendanceReportResponseDtoSerializer
    implements PrimitiveSerializer<AttendanceReportResponseDto> {
  @override
  final Iterable<Type> types = const [
    AttendanceReportResponseDto,
    _$AttendanceReportResponseDto,
  ];

  @override
  final String wireName = r'AttendanceReportResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttendanceReportResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'totalStudents';
    yield serializers.serialize(
      object.totalStudents,
      specifiedType: const FullType(num),
    );
    yield r'totalRecords';
    yield serializers.serialize(
      object.totalRecords,
      specifiedType: const FullType(num),
    );
    yield r'presentCount';
    yield serializers.serialize(
      object.presentCount,
      specifiedType: const FullType(num),
    );
    yield r'absentCount';
    yield serializers.serialize(
      object.absentCount,
      specifiedType: const FullType(num),
    );
    yield r'lateCount';
    yield serializers.serialize(
      object.lateCount,
      specifiedType: const FullType(num),
    );
    yield r'attendanceRate';
    yield serializers.serialize(
      object.attendanceRate,
      specifiedType: const FullType(String),
    );
    yield r'studentStats';
    yield serializers.serialize(
      object.studentStats,
      specifiedType: const FullType(BuiltList, [
        FullType(AttendanceStudentStatDto),
      ]),
    );
    yield r'profileMap';
    yield serializers.serialize(
      object.profileMap,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(String),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AttendanceReportResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AttendanceReportResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'totalStudents':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalStudents = valueDes;
          break;
        case r'totalRecords':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalRecords = valueDes;
          break;
        case r'presentCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.presentCount = valueDes;
          break;
        case r'absentCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.absentCount = valueDes;
          break;
        case r'lateCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.lateCount = valueDes;
          break;
        case r'attendanceRate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attendanceRate = valueDes;
          break;
        case r'studentStats':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AttendanceStudentStatDto),
                    ]),
                  )
                  as BuiltList<AttendanceStudentStatDto>;
          result.studentStats.replace(valueDes);
          break;
        case r'profileMap':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(String),
                    ]),
                  )
                  as BuiltMap<String, String>;
          result.profileMap.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AttendanceReportResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttendanceReportResponseDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
