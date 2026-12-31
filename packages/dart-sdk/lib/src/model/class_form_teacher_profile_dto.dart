//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_form_teacher_profile_dto.g.dart';

/// ClassFormTeacherProfileDto
///
/// Properties:
/// * [fullName]
@BuiltValue()
abstract class ClassFormTeacherProfileDto
    implements
        Built<ClassFormTeacherProfileDto, ClassFormTeacherProfileDtoBuilder> {
  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  ClassFormTeacherProfileDto._();

  factory ClassFormTeacherProfileDto(
          [void updates(ClassFormTeacherProfileDtoBuilder b)]) =
      _$ClassFormTeacherProfileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassFormTeacherProfileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassFormTeacherProfileDto> get serializer =>
      _$ClassFormTeacherProfileDtoSerializer();
}

class _$ClassFormTeacherProfileDtoSerializer
    implements PrimitiveSerializer<ClassFormTeacherProfileDto> {
  @override
  final Iterable<Type> types = const [
    ClassFormTeacherProfileDto,
    _$ClassFormTeacherProfileDto
  ];

  @override
  final String wireName = r'ClassFormTeacherProfileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassFormTeacherProfileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'full_name';
    yield object.fullName == null
        ? null
        : serializers.serialize(
            object.fullName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassFormTeacherProfileDto object, {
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
    required ClassFormTeacherProfileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.fullName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClassFormTeacherProfileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassFormTeacherProfileDtoBuilder();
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
