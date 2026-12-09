//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_custody_event_dto.g.dart';

/// AssetStockModelCustodyEventDto
///
/// Properties:
/// * [id]
/// * [versionNo]
/// * [eventType]
/// * [handoverId]
/// * [organizationId]
/// * [createdBy]
/// * [createdAt]
@BuiltValue()
abstract class AssetStockModelCustodyEventDto
    implements
        Built<
          AssetStockModelCustodyEventDto,
          AssetStockModelCustodyEventDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'event_type')
  AssetStockModelCustodyEventDtoEventTypeEnum get eventType;
  // enum eventTypeEnum {  RELEASED,  RECEIVED,  };

  @BuiltValueField(wireName: r'handover_id')
  String get handoverId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  String get createdAt;

  AssetStockModelCustodyEventDto._();

  factory AssetStockModelCustodyEventDto([
    void updates(AssetStockModelCustodyEventDtoBuilder b),
  ]) = _$AssetStockModelCustodyEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelCustodyEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelCustodyEventDto> get serializer =>
      _$AssetStockModelCustodyEventDtoSerializer();
}

class _$AssetStockModelCustodyEventDtoSerializer
    implements PrimitiveSerializer<AssetStockModelCustodyEventDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelCustodyEventDto,
    _$AssetStockModelCustodyEventDto,
  ];

  @override
  final String wireName = r'AssetStockModelCustodyEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelCustodyEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'event_type';
    yield serializers.serialize(
      object.eventType,
      specifiedType: const FullType(
        AssetStockModelCustodyEventDtoEventTypeEnum,
      ),
    );
    yield r'handover_id';
    yield serializers.serialize(
      object.handoverId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelCustodyEventDto object, {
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
    required AssetStockModelCustodyEventDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'event_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetStockModelCustodyEventDtoEventTypeEnum,
                    ),
                  )
                  as AssetStockModelCustodyEventDtoEventTypeEnum;
          result.eventType = valueDes;
          break;
        case r'handover_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.handoverId = valueDes;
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
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelCustodyEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelCustodyEventDtoBuilder();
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

class AssetStockModelCustodyEventDtoEventTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RELEASED')
  static const AssetStockModelCustodyEventDtoEventTypeEnum RELEASED =
      _$assetStockModelCustodyEventDtoEventTypeEnum_RELEASED;
  @BuiltValueEnumConst(wireName: r'RECEIVED')
  static const AssetStockModelCustodyEventDtoEventTypeEnum RECEIVED =
      _$assetStockModelCustodyEventDtoEventTypeEnum_RECEIVED;

  static Serializer<AssetStockModelCustodyEventDtoEventTypeEnum>
  get serializer => _$assetStockModelCustodyEventDtoEventTypeEnumSerializer;

  const AssetStockModelCustodyEventDtoEventTypeEnum._(String name)
    : super(name);

  static BuiltSet<AssetStockModelCustodyEventDtoEventTypeEnum> get values =>
      _$assetStockModelCustodyEventDtoEventTypeEnumValues;
  static AssetStockModelCustodyEventDtoEventTypeEnum valueOf(String name) =>
      _$assetStockModelCustodyEventDtoEventTypeEnumValueOf(name);
}
