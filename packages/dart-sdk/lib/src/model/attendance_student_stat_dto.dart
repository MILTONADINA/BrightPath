//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attendance_student_stat_dto.g.dart';

/// AttendanceStudentStatDto
///
/// Properties:
/// * [studentId]
/// * [studentName]
/// * [totalDays]
/// * [present]
/// * [absent]
/// * [late_]
/// * [rate] - Present percentage, fixed to one decimal place
@BuiltValue()
abstract class AttendanceStudentStatDto
    implements
        Built<AttendanceStudentStatDto, AttendanceStudentStatDtoBuilder> {
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  @BuiltValueField(wireName: r'studentName')
  String get studentName;

  @BuiltValueField(wireName: r'totalDays')
  num get totalDays;

  @BuiltValueField(wireName: r'present')
  num get present;

  @BuiltValueField(wireName: r'absent')
  num get absent;

  @BuiltValueField(wireName: r'late')
  num get late_;

  /// Present percentage, fixed to one decimal place
  @BuiltValueField(wireName: r'rate')
  String get rate;

  AttendanceStudentStatDto._();

  factory AttendanceStudentStatDto([
    void updates(AttendanceStudentStatDtoBuilder b),
  ]) = _$AttendanceStudentStatDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttendanceStudentStatDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttendanceStudentStatDto> get serializer =>
      _$AttendanceStudentStatDtoSerializer();
}

class _$AttendanceStudentStatDtoSerializer
    implements PrimitiveSerializer<AttendanceStudentStatDto> {
  @override
  final Iterable<Type> types = const [
    AttendanceStudentStatDto,
    _$AttendanceStudentStatDto,
  ];

  @override
  final String wireName = r'AttendanceStudentStatDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttendanceStudentStatDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'studentName';
    yield serializers.serialize(
      object.studentName,
      specifiedType: const FullType(String),
    );
    yield r'totalDays';
    yield serializers.serialize(
      object.totalDays,
      specifiedType: const FullType(num),
    );
    yield r'present';
    yield serializers.serialize(
      object.present,
      specifiedType: const FullType(num),
    );
    yield r'absent';
    yield serializers.serialize(
      object.absent,
      specifiedType: const FullType(num),
    );
    yield r'late';
    yield serializers.serialize(
      object.late_,
      specifiedType: const FullType(num),
    );
    yield r'rate';
    yield serializers.serialize(
      object.rate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AttendanceStudentStatDto object, {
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
    required AttendanceStudentStatDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'studentName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentName = valueDes;
          break;
        case r'totalDays':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalDays = valueDes;
          break;
        case r'present':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.present = valueDes;
          break;
        case r'absent':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.absent = valueDes;
          break;
        case r'late':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.late_ = valueDes;
          break;
        case r'rate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.rate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AttendanceStudentStatDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttendanceStudentStatDtoBuilder();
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
