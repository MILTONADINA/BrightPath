//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_valuation_missing_dto.g.dart';

/// AssetStockModelValuationMissingDto
///
/// Properties:
/// * [status]
/// * [reason]
/// * [assetId]
/// * [asOf]
@BuiltValue()
abstract class AssetStockModelValuationMissingDto
    implements
        Built<
          AssetStockModelValuationMissingDto,
          AssetStockModelValuationMissingDtoBuilder
        > {
  @BuiltValueField(wireName: r'status')
  AssetStockModelValuationMissingDtoStatusEnum get status;
  // enum statusEnum {  POLICY_MISSING,  };

  @BuiltValueField(wireName: r'reason')
  AssetStockModelValuationMissingDtoReasonEnum get reason;
  // enum reasonEnum {  UNVERSIONED,  NO_VERSION_IN_FORCE,  ACCOUNTING_POLICY_UNAVAILABLE,  ACCOUNTING_VERSION_NOT_IN_FORCE,  ACCOUNTING_METHOD_UNDECIDED,  };

  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  @BuiltValueField(wireName: r'as_of')
  String get asOf;

  AssetStockModelValuationMissingDto._();

  factory AssetStockModelValuationMissingDto([
    void updates(AssetStockModelValuationMissingDtoBuilder b),
  ]) = _$AssetStockModelValuationMissingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelValuationMissingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelValuationMissingDto> get serializer =>
      _$AssetStockModelValuationMissingDtoSerializer();
}

class _$AssetStockModelValuationMissingDtoSerializer
    implements PrimitiveSerializer<AssetStockModelValuationMissingDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelValuationMissingDto,
    _$AssetStockModelValuationMissingDto,
  ];

  @override
  final String wireName = r'AssetStockModelValuationMissingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelValuationMissingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        AssetStockModelValuationMissingDtoStatusEnum,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(
        AssetStockModelValuationMissingDtoReasonEnum,
      ),
    );
    yield r'asset_id';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelValuationMissingDto object, {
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
    required AssetStockModelValuationMissingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetStockModelValuationMissingDtoStatusEnum,
                    ),
                  )
                  as AssetStockModelValuationMissingDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetStockModelValuationMissingDtoReasonEnum,
                    ),
                  )
                  as AssetStockModelValuationMissingDtoReasonEnum;
          result.reason = valueDes;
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
        case r'as_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.asOf = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelValuationMissingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelValuationMissingDtoBuilder();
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

class AssetStockModelValuationMissingDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'POLICY_MISSING')
  static const AssetStockModelValuationMissingDtoStatusEnum POLICY_MISSING =
      _$assetStockModelValuationMissingDtoStatusEnum_POLICY_MISSING;

  static Serializer<AssetStockModelValuationMissingDtoStatusEnum>
  get serializer => _$assetStockModelValuationMissingDtoStatusEnumSerializer;

  const AssetStockModelValuationMissingDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<AssetStockModelValuationMissingDtoStatusEnum> get values =>
      _$assetStockModelValuationMissingDtoStatusEnumValues;
  static AssetStockModelValuationMissingDtoStatusEnum valueOf(String name) =>
      _$assetStockModelValuationMissingDtoStatusEnumValueOf(name);
}

class AssetStockModelValuationMissingDtoReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UNVERSIONED')
  static const AssetStockModelValuationMissingDtoReasonEnum UNVERSIONED =
      _$assetStockModelValuationMissingDtoReasonEnum_UNVERSIONED;
  @BuiltValueEnumConst(wireName: r'NO_VERSION_IN_FORCE')
  static const AssetStockModelValuationMissingDtoReasonEnum
  NO_VERSION_IN_FORCE =
      _$assetStockModelValuationMissingDtoReasonEnum_NO_VERSION_IN_FORCE;
  @BuiltValueEnumConst(wireName: r'ACCOUNTING_POLICY_UNAVAILABLE')
  static const AssetStockModelValuationMissingDtoReasonEnum
  ACCOUNTING_POLICY_UNAVAILABLE =
      _$assetStockModelValuationMissingDtoReasonEnum_ACCOUNTING_POLICY_UNAVAILABLE;
  @BuiltValueEnumConst(wireName: r'ACCOUNTING_VERSION_NOT_IN_FORCE')
  static const AssetStockModelValuationMissingDtoReasonEnum
  ACCOUNTING_VERSION_NOT_IN_FORCE =
      _$assetStockModelValuationMissingDtoReasonEnum_ACCOUNTING_VERSION_NOT_IN_FORCE;
  @BuiltValueEnumConst(wireName: r'ACCOUNTING_METHOD_UNDECIDED')
  static const AssetStockModelValuationMissingDtoReasonEnum
  ACCOUNTING_METHOD_UNDECIDED =
      _$assetStockModelValuationMissingDtoReasonEnum_ACCOUNTING_METHOD_UNDECIDED;

  static Serializer<AssetStockModelValuationMissingDtoReasonEnum>
  get serializer => _$assetStockModelValuationMissingDtoReasonEnumSerializer;

  const AssetStockModelValuationMissingDtoReasonEnum._(String name)
    : super(name);

  static BuiltSet<AssetStockModelValuationMissingDtoReasonEnum> get values =>
      _$assetStockModelValuationMissingDtoReasonEnumValues;
  static AssetStockModelValuationMissingDtoReasonEnum valueOf(String name) =>
      _$assetStockModelValuationMissingDtoReasonEnumValueOf(name);
}
