//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_thesis_student_dto.g.dart';

/// UniversityThesisStudentDto
///
/// Properties:
/// * [firstName]
/// * [lastName]
@BuiltValue()
abstract class UniversityThesisStudentDto
    implements
        Built<UniversityThesisStudentDto, UniversityThesisStudentDtoBuilder> {
  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  @BuiltValueField(wireName: r'last_name')
  String get lastName;

  UniversityThesisStudentDto._();

  factory UniversityThesisStudentDto(
          [void updates(UniversityThesisStudentDtoBuilder b)]) =
      _$UniversityThesisStudentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityThesisStudentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityThesisStudentDto> get serializer =>
      _$UniversityThesisStudentDtoSerializer();
}

class _$UniversityThesisStudentDtoSerializer
    implements PrimitiveSerializer<UniversityThesisStudentDto> {
  @override
  final Iterable<Type> types = const [
    UniversityThesisStudentDto,
    _$UniversityThesisStudentDto
  ];

  @override
  final String wireName = r'UniversityThesisStudentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityThesisStudentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'first_name';
    yield serializers.serialize(
      object.firstName,
      specifiedType: const FullType(String),
    );
    yield r'last_name';
    yield serializers.serialize(
      object.lastName,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityThesisStudentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UniversityThesisStudentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'first_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.firstName = valueDes;
          break;
        case r'last_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.lastName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityThesisStudentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityThesisStudentDtoBuilder();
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
