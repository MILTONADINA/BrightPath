//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_material_course_ref_dto.g.dart';

/// LmsMaterialCourseRefDto
///
/// Properties:
/// * [name]
/// * [code]
@BuiltValue()
abstract class LmsMaterialCourseRefDto
    implements Built<LmsMaterialCourseRefDto, LmsMaterialCourseRefDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'code')
  String get code;

  LmsMaterialCourseRefDto._();

  factory LmsMaterialCourseRefDto([
    void updates(LmsMaterialCourseRefDtoBuilder b),
  ]) = _$LmsMaterialCourseRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsMaterialCourseRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsMaterialCourseRefDto> get serializer =>
      _$LmsMaterialCourseRefDtoSerializer();
}

class _$LmsMaterialCourseRefDtoSerializer
    implements PrimitiveSerializer<LmsMaterialCourseRefDto> {
  @override
  final Iterable<Type> types = const [
    LmsMaterialCourseRefDto,
    _$LmsMaterialCourseRefDto,
  ];

  @override
  final String wireName = r'LmsMaterialCourseRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsMaterialCourseRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsMaterialCourseRefDto object, {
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
    required LmsMaterialCourseRefDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsMaterialCourseRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsMaterialCourseRefDtoBuilder();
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
