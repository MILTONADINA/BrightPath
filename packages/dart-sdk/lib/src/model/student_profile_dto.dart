//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/full_name_profile_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_profile_dto.g.dart';

/// StudentProfileDto
///
/// Properties:
/// * [profiles]
@BuiltValue()
abstract class StudentProfileDto
    implements Built<StudentProfileDto, StudentProfileDtoBuilder> {
  @BuiltValueField(wireName: r'profiles')
  FullNameProfileDto? get profiles;

  StudentProfileDto._();

  factory StudentProfileDto([void updates(StudentProfileDtoBuilder b)]) =
      _$StudentProfileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentProfileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentProfileDto> get serializer =>
      _$StudentProfileDtoSerializer();
}

class _$StudentProfileDtoSerializer
    implements PrimitiveSerializer<StudentProfileDto> {
  @override
  final Iterable<Type> types = const [StudentProfileDto, _$StudentProfileDto];

  @override
  final String wireName = r'StudentProfileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentProfileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profiles';
    yield object.profiles == null
        ? null
        : serializers.serialize(
            object.profiles,
            specifiedType: const FullType.nullable(FullNameProfileDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentProfileDto object, {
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
    required StudentProfileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profiles':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(FullNameProfileDto),
          ) as FullNameProfileDto?;
          if (valueDes == null) continue;
          result.profiles.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentProfileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentProfileDtoBuilder();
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
