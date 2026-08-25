//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enroll_student_dto.g.dart';

/// EnrollStudentDto
///
/// Properties:
/// * [studentId] - Student ID to enroll
/// * [role] - Role within the activity
@BuiltValue()
abstract class EnrollStudentDto
    implements Built<EnrollStudentDto, EnrollStudentDtoBuilder> {
  /// Student ID to enroll
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  /// Role within the activity
  @BuiltValueField(wireName: r'role')
  String? get role;

  EnrollStudentDto._();

  factory EnrollStudentDto([void updates(EnrollStudentDtoBuilder b)]) =
      _$EnrollStudentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrollStudentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrollStudentDto> get serializer =>
      _$EnrollStudentDtoSerializer();
}

class _$EnrollStudentDtoSerializer
    implements PrimitiveSerializer<EnrollStudentDto> {
  @override
  final Iterable<Type> types = const [EnrollStudentDto, _$EnrollStudentDto];

  @override
  final String wireName = r'EnrollStudentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrollStudentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    if (object.role != null) {
      yield r'role';
      yield serializers.serialize(
        object.role,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrollStudentDto object, {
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
    required EnrollStudentDtoBuilder result,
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
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.role = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrollStudentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrollStudentDtoBuilder();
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
