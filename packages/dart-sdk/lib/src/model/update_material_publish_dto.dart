//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_material_publish_dto.g.dart';

/// UpdateMaterialPublishDto
///
/// Properties:
/// * [isPublished] - Whether the material is published (visible to students) or kept as a draft.
@BuiltValue()
abstract class UpdateMaterialPublishDto
    implements
        Built<UpdateMaterialPublishDto, UpdateMaterialPublishDtoBuilder> {
  /// Whether the material is published (visible to students) or kept as a draft.
  @BuiltValueField(wireName: r'isPublished')
  bool get isPublished;

  UpdateMaterialPublishDto._();

  factory UpdateMaterialPublishDto([
    void updates(UpdateMaterialPublishDtoBuilder b),
  ]) = _$UpdateMaterialPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateMaterialPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateMaterialPublishDto> get serializer =>
      _$UpdateMaterialPublishDtoSerializer();
}

class _$UpdateMaterialPublishDtoSerializer
    implements PrimitiveSerializer<UpdateMaterialPublishDto> {
  @override
  final Iterable<Type> types = const [
    UpdateMaterialPublishDto,
    _$UpdateMaterialPublishDto,
  ];

  @override
  final String wireName = r'UpdateMaterialPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateMaterialPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'isPublished';
    yield serializers.serialize(
      object.isPublished,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateMaterialPublishDto object, {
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
    required UpdateMaterialPublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'isPublished':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isPublished = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateMaterialPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateMaterialPublishDtoBuilder();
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
