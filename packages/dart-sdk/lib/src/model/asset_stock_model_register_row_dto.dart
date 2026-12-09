//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_stock_model_money_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_register_row_dto.g.dart';

/// AssetStockModelRegisterRowDto
///
/// Properties:
/// * [id]
/// * [assetCode]
/// * [assetName]
/// * [organizationId] - Custody holder school leaf
/// * [legalOwnerOrganizationId]
/// * [classCode]
/// * [state]
/// * [purchase]
/// * [valuationStatus]
/// * [custodyVersion]
@BuiltValue()
abstract class AssetStockModelRegisterRowDto
    implements
        Built<
          AssetStockModelRegisterRowDto,
          AssetStockModelRegisterRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'asset_code')
  String get assetCode;

  @BuiltValueField(wireName: r'asset_name')
  String get assetName;

  /// Custody holder school leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'legal_owner_organization_id')
  String? get legalOwnerOrganizationId;

  @BuiltValueField(wireName: r'class_code')
  String? get classCode;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'purchase')
  AssetStockModelMoneyDto get purchase;

  @BuiltValueField(wireName: r'valuation_status')
  AssetStockModelRegisterRowDtoValuationStatusEnum get valuationStatus;
  // enum valuationStatusEnum {  POLICY_MISSING,  CLASS_NOT_ENABLED,  };

  @BuiltValueField(wireName: r'custody_version')
  num get custodyVersion;

  AssetStockModelRegisterRowDto._();

  factory AssetStockModelRegisterRowDto([
    void updates(AssetStockModelRegisterRowDtoBuilder b),
  ]) = _$AssetStockModelRegisterRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelRegisterRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelRegisterRowDto> get serializer =>
      _$AssetStockModelRegisterRowDtoSerializer();
}

class _$AssetStockModelRegisterRowDtoSerializer
    implements PrimitiveSerializer<AssetStockModelRegisterRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelRegisterRowDto,
    _$AssetStockModelRegisterRowDto,
  ];

  @override
  final String wireName = r'AssetStockModelRegisterRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelRegisterRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'asset_code';
    yield serializers.serialize(
      object.assetCode,
      specifiedType: const FullType(String),
    );
    yield r'asset_name';
    yield serializers.serialize(
      object.assetName,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'legal_owner_organization_id';
    yield object.legalOwnerOrganizationId == null
        ? null
        : serializers.serialize(
            object.legalOwnerOrganizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'class_code';
    yield object.classCode == null
        ? null
        : serializers.serialize(
            object.classCode,
            specifiedType: const FullType.nullable(String),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'purchase';
    yield serializers.serialize(
      object.purchase,
      specifiedType: const FullType(AssetStockModelMoneyDto),
    );
    yield r'valuation_status';
    yield serializers.serialize(
      object.valuationStatus,
      specifiedType: const FullType(
        AssetStockModelRegisterRowDtoValuationStatusEnum,
      ),
    );
    yield r'custody_version';
    yield serializers.serialize(
      object.custodyVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelRegisterRowDto object, {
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
    required AssetStockModelRegisterRowDtoBuilder result,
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
        case r'asset_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetCode = valueDes;
          break;
        case r'asset_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetName = valueDes;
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
        case r'legal_owner_organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.legalOwnerOrganizationId = valueDes;
          break;
        case r'class_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.classCode = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'purchase':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetStockModelMoneyDto),
                  )
                  as AssetStockModelMoneyDto;
          result.purchase.replace(valueDes);
          break;
        case r'valuation_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetStockModelRegisterRowDtoValuationStatusEnum,
                    ),
                  )
                  as AssetStockModelRegisterRowDtoValuationStatusEnum;
          result.valuationStatus = valueDes;
          break;
        case r'custody_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.custodyVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelRegisterRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelRegisterRowDtoBuilder();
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

class AssetStockModelRegisterRowDtoValuationStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'POLICY_MISSING')
  static const AssetStockModelRegisterRowDtoValuationStatusEnum POLICY_MISSING =
      _$assetStockModelRegisterRowDtoValuationStatusEnum_POLICY_MISSING;
  @BuiltValueEnumConst(wireName: r'CLASS_NOT_ENABLED')
  static const AssetStockModelRegisterRowDtoValuationStatusEnum
  CLASS_NOT_ENABLED =
      _$assetStockModelRegisterRowDtoValuationStatusEnum_CLASS_NOT_ENABLED;

  static Serializer<AssetStockModelRegisterRowDtoValuationStatusEnum>
  get serializer =>
      _$assetStockModelRegisterRowDtoValuationStatusEnumSerializer;

  const AssetStockModelRegisterRowDtoValuationStatusEnum._(String name)
    : super(name);

  static BuiltSet<AssetStockModelRegisterRowDtoValuationStatusEnum>
  get values => _$assetStockModelRegisterRowDtoValuationStatusEnumValues;
  static AssetStockModelRegisterRowDtoValuationStatusEnum valueOf(
    String name,
  ) => _$assetStockModelRegisterRowDtoValuationStatusEnumValueOf(name);
}
