//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_exam_suppressible_cell_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_sitting_attendance_report_row.g.dart';

/// UniversityExamSittingAttendanceReportRow
///
/// Properties:
/// * [attendanceStatus]
/// * [count]
@BuiltValue()
abstract class UniversityExamSittingAttendanceReportRow
    implements
        Built<
          UniversityExamSittingAttendanceReportRow,
          UniversityExamSittingAttendanceReportRowBuilder
        > {
  @BuiltValueField(wireName: r'attendance_status')
  String get attendanceStatus;

  @BuiltValueField(wireName: r'count')
  UniversityExamSuppressibleCellView get count;

  UniversityExamSittingAttendanceReportRow._();

  factory UniversityExamSittingAttendanceReportRow([
    void updates(UniversityExamSittingAttendanceReportRowBuilder b),
  ]) = _$UniversityExamSittingAttendanceReportRow;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamSittingAttendanceReportRowBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamSittingAttendanceReportRow> get serializer =>
      _$UniversityExamSittingAttendanceReportRowSerializer();
}

class _$UniversityExamSittingAttendanceReportRowSerializer
    implements PrimitiveSerializer<UniversityExamSittingAttendanceReportRow> {
  @override
  final Iterable<Type> types = const [
    UniversityExamSittingAttendanceReportRow,
    _$UniversityExamSittingAttendanceReportRow,
  ];

  @override
  final String wireName = r'UniversityExamSittingAttendanceReportRow';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamSittingAttendanceReportRow object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'attendance_status';
    yield serializers.serialize(
      object.attendanceStatus,
      specifiedType: const FullType(String),
    );
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(UniversityExamSuppressibleCellView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamSittingAttendanceReportRow object, {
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
    required UniversityExamSittingAttendanceReportRowBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'attendance_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attendanceStatus = valueDes;
          break;
        case r'count':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamSuppressibleCellView,
                    ),
                  )
                  as UniversityExamSuppressibleCellView;
          result.count.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamSittingAttendanceReportRow deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamSittingAttendanceReportRowBuilder();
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
