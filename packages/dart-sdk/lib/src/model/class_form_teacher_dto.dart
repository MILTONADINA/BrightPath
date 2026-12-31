//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/class_form_teacher_profile_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_form_teacher_dto.g.dart';

/// ClassFormTeacherDto
///
/// Properties:
/// * [id]
/// * [profiles]
@BuiltValue()
abstract class ClassFormTeacherDto
    implements Built<ClassFormTeacherDto, ClassFormTeacherDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'profiles')
  ClassFormTeacherProfileDto? get profiles;

  ClassFormTeacherDto._();

  factory ClassFormTeacherDto([void updates(ClassFormTeacherDtoBuilder b)]) =
      _$ClassFormTeacherDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassFormTeacherDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassFormTeacherDto> get serializer =>
      _$ClassFormTeacherDtoSerializer();
}

class _$ClassFormTeacherDtoSerializer
    implements PrimitiveSerializer<ClassFormTeacherDto> {
  @override
  final Iterable<Type> types = const [
    ClassFormTeacherDto,
    _$ClassFormTeacherDto
  ];

  @override
  final String wireName = r'ClassFormTeacherDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassFormTeacherDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'profiles';
    yield object.profiles == null
        ? null
        : serializers.serialize(
            object.profiles,
            specifiedType: const FullType.nullable(ClassFormTeacherProfileDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassFormTeacherDto object, {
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
    required ClassFormTeacherDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'profiles':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(ClassFormTeacherProfileDto),
          ) as ClassFormTeacherProfileDto?;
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
  ClassFormTeacherDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassFormTeacherDtoBuilder();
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
