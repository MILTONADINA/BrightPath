//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'catalogue_publish_dto.g.dart';

/// CataloguePublishDto
///
/// Properties:
/// * [intentId] - The caller intent (FR-016)
@BuiltValue()
abstract class CataloguePublishDto
    implements Built<CataloguePublishDto, CataloguePublishDtoBuilder> {
  /// The caller intent (FR-016)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CataloguePublishDto._();

  factory CataloguePublishDto([void updates(CataloguePublishDtoBuilder b)]) =
      _$CataloguePublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CataloguePublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CataloguePublishDto> get serializer =>
      _$CataloguePublishDtoSerializer();
}

class _$CataloguePublishDtoSerializer
    implements PrimitiveSerializer<CataloguePublishDto> {
  @override
  final Iterable<Type> types = const [
    CataloguePublishDto,
    _$CataloguePublishDto
  ];

  @override
  final String wireName = r'CataloguePublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CataloguePublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CataloguePublishDto object, {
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
    required CataloguePublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CataloguePublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CataloguePublishDtoBuilder();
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
