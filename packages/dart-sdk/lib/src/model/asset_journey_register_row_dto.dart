//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_journey_purchase_cost_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_register_row_dto.g.dart';

/// AssetJourneyRegisterRowDto
///
/// Properties:
/// * [id]
/// * [assetCode]
/// * [assetName]
/// * [categoryId]
/// * [state]
/// * [condition]
/// * [custodyVersion]
/// * [purchaseCost] - Null when the price or the currency is missing
/// * [missing] - Missing source fields
@BuiltValue()
abstract class AssetJourneyRegisterRowDto
    implements
        Built<AssetJourneyRegisterRowDto, AssetJourneyRegisterRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'assetCode')
  String get assetCode;

  @BuiltValueField(wireName: r'assetName')
  String get assetName;

  @BuiltValueField(wireName: r'categoryId')
  String get categoryId;

  @BuiltValueField(wireName: r'state')
  AssetJourneyRegisterRowDtoStateEnum get state;
  // enum stateEnum {  ACTIVE,  DISPOSED,  MISSING,  OUT_OF_SERVICE,  };

  @BuiltValueField(wireName: r'condition')
  String? get condition;

  @BuiltValueField(wireName: r'custodyVersion')
  int get custodyVersion;

  /// Null when the price or the currency is missing
  @BuiltValueField(wireName: r'purchaseCost')
  AssetJourneyPurchaseCostDto? get purchaseCost;

  /// Missing source fields
  @BuiltValueField(wireName: r'missing')
  BuiltList<String> get missing;

  AssetJourneyRegisterRowDto._();

  factory AssetJourneyRegisterRowDto([
    void updates(AssetJourneyRegisterRowDtoBuilder b),
  ]) = _$AssetJourneyRegisterRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyRegisterRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyRegisterRowDto> get serializer =>
      _$AssetJourneyRegisterRowDtoSerializer();
}

class _$AssetJourneyRegisterRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyRegisterRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyRegisterRowDto,
    _$AssetJourneyRegisterRowDto,
  ];

  @override
  final String wireName = r'AssetJourneyRegisterRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyRegisterRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'assetCode';
    yield serializers.serialize(
      object.assetCode,
      specifiedType: const FullType(String),
    );
    yield r'assetName';
    yield serializers.serialize(
      object.assetName,
      specifiedType: const FullType(String),
    );
    yield r'categoryId';
    yield serializers.serialize(
      object.categoryId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(AssetJourneyRegisterRowDtoStateEnum),
    );
    yield r'condition';
    yield object.condition == null
        ? null
        : serializers.serialize(
            object.condition,
            specifiedType: const FullType.nullable(String),
          );
    yield r'custodyVersion';
    yield serializers.serialize(
      object.custodyVersion,
      specifiedType: const FullType(int),
    );
    yield r'purchaseCost';
    yield object.purchaseCost == null
        ? null
        : serializers.serialize(
            object.purchaseCost,
            specifiedType: const FullType.nullable(AssetJourneyPurchaseCostDto),
          );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyRegisterRowDto object, {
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
    required AssetJourneyRegisterRowDtoBuilder result,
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
        case r'assetCode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetCode = valueDes;
          break;
        case r'assetName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetName = valueDes;
          break;
        case r'categoryId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.categoryId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyRegisterRowDtoStateEnum,
                    ),
                  )
                  as AssetJourneyRegisterRowDtoStateEnum;
          result.state = valueDes;
          break;
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.condition = valueDes;
          break;
        case r'custodyVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.custodyVersion = valueDes;
          break;
        case r'purchaseCost':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AssetJourneyPurchaseCostDto,
                    ),
                  )
                  as AssetJourneyPurchaseCostDto?;
          if (valueDes == null) continue;
          result.purchaseCost.replace(valueDes);
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.missing.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyRegisterRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyRegisterRowDtoBuilder();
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

class AssetJourneyRegisterRowDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const AssetJourneyRegisterRowDtoStateEnum ACTIVE =
      _$assetJourneyRegisterRowDtoStateEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'DISPOSED')
  static const AssetJourneyRegisterRowDtoStateEnum DISPOSED =
      _$assetJourneyRegisterRowDtoStateEnum_DISPOSED;
  @BuiltValueEnumConst(wireName: r'MISSING')
  static const AssetJourneyRegisterRowDtoStateEnum MISSING =
      _$assetJourneyRegisterRowDtoStateEnum_MISSING;
  @BuiltValueEnumConst(wireName: r'OUT_OF_SERVICE')
  static const AssetJourneyRegisterRowDtoStateEnum OUT_OF_SERVICE =
      _$assetJourneyRegisterRowDtoStateEnum_OUT_OF_SERVICE;

  static Serializer<AssetJourneyRegisterRowDtoStateEnum> get serializer =>
      _$assetJourneyRegisterRowDtoStateEnumSerializer;

  const AssetJourneyRegisterRowDtoStateEnum._(String name) : super(name);

  static BuiltSet<AssetJourneyRegisterRowDtoStateEnum> get values =>
      _$assetJourneyRegisterRowDtoStateEnumValues;
  static AssetJourneyRegisterRowDtoStateEnum valueOf(String name) =>
      _$assetJourneyRegisterRowDtoStateEnumValueOf(name);
}
