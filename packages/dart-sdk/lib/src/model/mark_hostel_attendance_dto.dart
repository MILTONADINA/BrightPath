//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'mark_hostel_attendance_dto.g.dart';

/// MarkHostelAttendanceDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [date] - Attendance date
/// * [status] - Attendance status
@BuiltValue()
abstract class MarkHostelAttendanceDto
    implements Built<MarkHostelAttendanceDto, MarkHostelAttendanceDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Attendance date
  @BuiltValueField(wireName: r'date')
  String get date;

  /// Attendance status
  @BuiltValueField(wireName: r'status')
  MarkHostelAttendanceDtoStatusEnum get status;
  // enum statusEnum {  present,  absent,  late,  excused,  };

  MarkHostelAttendanceDto._();

  factory MarkHostelAttendanceDto([
    void updates(MarkHostelAttendanceDtoBuilder b),
  ]) = _$MarkHostelAttendanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MarkHostelAttendanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MarkHostelAttendanceDto> get serializer =>
      _$MarkHostelAttendanceDtoSerializer();
}

class _$MarkHostelAttendanceDtoSerializer
    implements PrimitiveSerializer<MarkHostelAttendanceDto> {
  @override
  final Iterable<Type> types = const [
    MarkHostelAttendanceDto,
    _$MarkHostelAttendanceDto,
  ];

  @override
  final String wireName = r'MarkHostelAttendanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MarkHostelAttendanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'date';
    yield serializers.serialize(
      object.date,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(MarkHostelAttendanceDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MarkHostelAttendanceDto object, {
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
    required MarkHostelAttendanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.date = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      MarkHostelAttendanceDtoStatusEnum,
                    ),
                  )
                  as MarkHostelAttendanceDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MarkHostelAttendanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MarkHostelAttendanceDtoBuilder();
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

class MarkHostelAttendanceDtoStatusEnum extends EnumClass {
  /// Attendance status
  @BuiltValueEnumConst(wireName: r'present')
  static const MarkHostelAttendanceDtoStatusEnum present =
      _$markHostelAttendanceDtoStatusEnum_present;

  /// Attendance status
  @BuiltValueEnumConst(wireName: r'absent')
  static const MarkHostelAttendanceDtoStatusEnum absent =
      _$markHostelAttendanceDtoStatusEnum_absent;

  /// Attendance status
  @BuiltValueEnumConst(wireName: r'late')
  static const MarkHostelAttendanceDtoStatusEnum late_ =
      _$markHostelAttendanceDtoStatusEnum_late_;

  /// Attendance status
  @BuiltValueEnumConst(wireName: r'excused')
  static const MarkHostelAttendanceDtoStatusEnum excused =
      _$markHostelAttendanceDtoStatusEnum_excused;

  static Serializer<MarkHostelAttendanceDtoStatusEnum> get serializer =>
      _$markHostelAttendanceDtoStatusEnumSerializer;

  const MarkHostelAttendanceDtoStatusEnum._(String name) : super(name);

  static BuiltSet<MarkHostelAttendanceDtoStatusEnum> get values =>
      _$markHostelAttendanceDtoStatusEnumValues;
  static MarkHostelAttendanceDtoStatusEnum valueOf(String name) =>
      _$markHostelAttendanceDtoStatusEnumValueOf(name);
}
