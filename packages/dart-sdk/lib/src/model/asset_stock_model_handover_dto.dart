//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_stock_model_custody_event_dto.dart';
import 'package:brightpath_api/src/model/asset_stock_model_outcome_record_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_handover_dto.g.dart';

/// AssetStockModelHandoverDto
///
/// Properties:
/// * [id]
/// * [assetId]
/// * [baseCustodyVersion]
/// * [sourceOrganizationId]
/// * [destinationOrganizationId]
/// * [status] - RECEIVED unless an explicit final outcome is recorded
/// * [legs]
/// * [outcome]
/// * [createdAt]
@BuiltValue()
abstract class AssetStockModelHandoverDto
    implements
        Built<AssetStockModelHandoverDto, AssetStockModelHandoverDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  @BuiltValueField(wireName: r'base_custody_version')
  num get baseCustodyVersion;

  @BuiltValueField(wireName: r'source_organization_id')
  String get sourceOrganizationId;

  @BuiltValueField(wireName: r'destination_organization_id')
  String get destinationOrganizationId;

  /// RECEIVED unless an explicit final outcome is recorded
  @BuiltValueField(wireName: r'status')
  AssetStockModelHandoverDtoStatusEnum get status;
  // enum statusEnum {  RECEIVED,  REJECTED,  CANCELLED,  INDETERMINATE,  };

  @BuiltValueField(wireName: r'legs')
  BuiltList<AssetStockModelCustodyEventDto> get legs;

  @BuiltValueField(wireName: r'outcome')
  AssetStockModelOutcomeRecordDto? get outcome;

  @BuiltValueField(wireName: r'created_at')
  String get createdAt;

  AssetStockModelHandoverDto._();

  factory AssetStockModelHandoverDto([
    void updates(AssetStockModelHandoverDtoBuilder b),
  ]) = _$AssetStockModelHandoverDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelHandoverDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelHandoverDto> get serializer =>
      _$AssetStockModelHandoverDtoSerializer();
}

class _$AssetStockModelHandoverDtoSerializer
    implements PrimitiveSerializer<AssetStockModelHandoverDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelHandoverDto,
    _$AssetStockModelHandoverDto,
  ];

  @override
  final String wireName = r'AssetStockModelHandoverDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelHandoverDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'asset_id';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'base_custody_version';
    yield serializers.serialize(
      object.baseCustodyVersion,
      specifiedType: const FullType(num),
    );
    yield r'source_organization_id';
    yield serializers.serialize(
      object.sourceOrganizationId,
      specifiedType: const FullType(String),
    );
    yield r'destination_organization_id';
    yield serializers.serialize(
      object.destinationOrganizationId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(AssetStockModelHandoverDtoStatusEnum),
    );
    yield r'legs';
    yield serializers.serialize(
      object.legs,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetStockModelCustodyEventDto),
      ]),
    );
    yield r'outcome';
    yield object.outcome == null
        ? null
        : serializers.serialize(
            object.outcome,
            specifiedType: const FullType.nullable(
              AssetStockModelOutcomeRecordDto,
            ),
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
    AssetStockModelHandoverDto object, {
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
    required AssetStockModelHandoverDtoBuilder result,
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
        case r'asset_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetId = valueDes;
          break;
        case r'base_custody_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseCustodyVersion = valueDes;
          break;
        case r'source_organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceOrganizationId = valueDes;
          break;
        case r'destination_organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destinationOrganizationId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetStockModelHandoverDtoStatusEnum,
                    ),
                  )
                  as AssetStockModelHandoverDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'legs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetStockModelCustodyEventDto),
                    ]),
                  )
                  as BuiltList<AssetStockModelCustodyEventDto>;
          result.legs.replace(valueDes);
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AssetStockModelOutcomeRecordDto,
                    ),
                  )
                  as AssetStockModelOutcomeRecordDto?;
          if (valueDes == null) continue;
          result.outcome.replace(valueDes);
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
  AssetStockModelHandoverDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelHandoverDtoBuilder();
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

class AssetStockModelHandoverDtoStatusEnum extends EnumClass {
  /// RECEIVED unless an explicit final outcome is recorded
  @BuiltValueEnumConst(wireName: r'RECEIVED')
  static const AssetStockModelHandoverDtoStatusEnum RECEIVED =
      _$assetStockModelHandoverDtoStatusEnum_RECEIVED;

  /// RECEIVED unless an explicit final outcome is recorded
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const AssetStockModelHandoverDtoStatusEnum REJECTED =
      _$assetStockModelHandoverDtoStatusEnum_REJECTED;

  /// RECEIVED unless an explicit final outcome is recorded
  @BuiltValueEnumConst(wireName: r'CANCELLED')
  static const AssetStockModelHandoverDtoStatusEnum CANCELLED =
      _$assetStockModelHandoverDtoStatusEnum_CANCELLED;

  /// RECEIVED unless an explicit final outcome is recorded
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const AssetStockModelHandoverDtoStatusEnum INDETERMINATE =
      _$assetStockModelHandoverDtoStatusEnum_INDETERMINATE;

  static Serializer<AssetStockModelHandoverDtoStatusEnum> get serializer =>
      _$assetStockModelHandoverDtoStatusEnumSerializer;

  const AssetStockModelHandoverDtoStatusEnum._(String name) : super(name);

  static BuiltSet<AssetStockModelHandoverDtoStatusEnum> get values =>
      _$assetStockModelHandoverDtoStatusEnumValues;
  static AssetStockModelHandoverDtoStatusEnum valueOf(String name) =>
      _$assetStockModelHandoverDtoStatusEnumValueOf(name);
}
