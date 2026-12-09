//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/catalogue_manifest_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_catalogue_closure_dto.g.dart';

/// PublishCatalogueClosureDto
///
/// Properties:
/// * [intentId] - Idempotency key for this publication
/// * [organizationId] - Leaf school publishing the closure
/// * [items]
@BuiltValue()
abstract class PublishCatalogueClosureDto
    implements
        Built<PublishCatalogueClosureDto, PublishCatalogueClosureDtoBuilder> {
  /// Idempotency key for this publication
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school publishing the closure
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'items')
  BuiltList<CatalogueManifestItemDto> get items;

  PublishCatalogueClosureDto._();

  factory PublishCatalogueClosureDto([
    void updates(PublishCatalogueClosureDtoBuilder b),
  ]) = _$PublishCatalogueClosureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishCatalogueClosureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishCatalogueClosureDto> get serializer =>
      _$PublishCatalogueClosureDtoSerializer();
}

class _$PublishCatalogueClosureDtoSerializer
    implements PrimitiveSerializer<PublishCatalogueClosureDto> {
  @override
  final Iterable<Type> types = const [
    PublishCatalogueClosureDto,
    _$PublishCatalogueClosureDto,
  ];

  @override
  final String wireName = r'PublishCatalogueClosureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishCatalogueClosureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(CatalogueManifestItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishCatalogueClosureDto object, {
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
    required PublishCatalogueClosureDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CatalogueManifestItemDto),
                    ]),
                  )
                  as BuiltList<CatalogueManifestItemDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishCatalogueClosureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishCatalogueClosureDtoBuilder();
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
