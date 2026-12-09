//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'repeat_enrollment_dto.g.dart';

/// RepeatEnrollmentDto
///
/// Properties:
/// * [studentId]
/// * [classId]
/// * [exitReason] - Reason for repeating
@BuiltValue()
abstract class RepeatEnrollmentDto
    implements Built<RepeatEnrollmentDto, RepeatEnrollmentDtoBuilder> {
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'class_id')
  String get classId;

  /// Reason for repeating
  @BuiltValueField(wireName: r'exit_reason')
  String get exitReason;

  RepeatEnrollmentDto._();

  factory RepeatEnrollmentDto([void updates(RepeatEnrollmentDtoBuilder b)]) =
      _$RepeatEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RepeatEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RepeatEnrollmentDto> get serializer =>
      _$RepeatEnrollmentDtoSerializer();
}

class _$RepeatEnrollmentDtoSerializer
    implements PrimitiveSerializer<RepeatEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    RepeatEnrollmentDto,
    _$RepeatEnrollmentDto,
  ];

  @override
  final String wireName = r'RepeatEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RepeatEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'class_id';
    yield serializers.serialize(
      object.classId,
      specifiedType: const FullType(String),
    );
    yield r'exit_reason';
    yield serializers.serialize(
      object.exitReason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RepeatEnrollmentDto object, {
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
    required RepeatEnrollmentDtoBuilder result,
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
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
          break;
        case r'exit_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exitReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RepeatEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RepeatEnrollmentDtoBuilder();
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
