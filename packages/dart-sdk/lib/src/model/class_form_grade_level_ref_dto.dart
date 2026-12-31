//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_form_grade_level_ref_dto.g.dart';

/// ClassFormGradeLevelRefDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [level]
@BuiltValue()
abstract class ClassFormGradeLevelRefDto
    implements
        Built<ClassFormGradeLevelRefDto, ClassFormGradeLevelRefDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'level')
  num get level;

  ClassFormGradeLevelRefDto._();

  factory ClassFormGradeLevelRefDto(
          [void updates(ClassFormGradeLevelRefDtoBuilder b)]) =
      _$ClassFormGradeLevelRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassFormGradeLevelRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassFormGradeLevelRefDto> get serializer =>
      _$ClassFormGradeLevelRefDtoSerializer();
}

class _$ClassFormGradeLevelRefDtoSerializer
    implements PrimitiveSerializer<ClassFormGradeLevelRefDto> {
  @override
  final Iterable<Type> types = const [
    ClassFormGradeLevelRefDto,
    _$ClassFormGradeLevelRefDto
  ];

  @override
  final String wireName = r'ClassFormGradeLevelRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassFormGradeLevelRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'level';
    yield serializers.serialize(
      object.level,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassFormGradeLevelRefDto object, {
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
    required ClassFormGradeLevelRefDtoBuilder result,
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
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'level':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.level = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClassFormGradeLevelRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassFormGradeLevelRefDtoBuilder();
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
