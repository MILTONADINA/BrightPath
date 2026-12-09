//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_model_outcome_dto.g.dart';

/// AssetStockModelOutcomeDto
///
/// Properties:
/// * [intentId] - Stable operation id
/// * [outcome]
/// * [reason]
@BuiltValue()
abstract class AssetStockModelOutcomeDto
    implements
        Built<AssetStockModelOutcomeDto, AssetStockModelOutcomeDtoBuilder> {
  /// Stable operation id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  AssetStockModelOutcomeDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  REJECTED,  CANCELLED,  INDETERMINATE,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  AssetStockModelOutcomeDto._();

  factory AssetStockModelOutcomeDto([
    void updates(AssetStockModelOutcomeDtoBuilder b),
  ]) = _$AssetStockModelOutcomeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockModelOutcomeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockModelOutcomeDto> get serializer =>
      _$AssetStockModelOutcomeDtoSerializer();
}

class _$AssetStockModelOutcomeDtoSerializer
    implements PrimitiveSerializer<AssetStockModelOutcomeDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockModelOutcomeDto,
    _$AssetStockModelOutcomeDto,
  ];

  @override
  final String wireName = r'AssetStockModelOutcomeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockModelOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(AssetStockModelOutcomeDtoOutcomeEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockModelOutcomeDto object, {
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
    required AssetStockModelOutcomeDtoBuilder result,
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetStockModelOutcomeDtoOutcomeEnum,
                    ),
                  )
                  as AssetStockModelOutcomeDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockModelOutcomeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockModelOutcomeDtoBuilder();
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

class AssetStockModelOutcomeDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const AssetStockModelOutcomeDtoOutcomeEnum REJECTED =
      _$assetStockModelOutcomeDtoOutcomeEnum_REJECTED;
  @BuiltValueEnumConst(wireName: r'CANCELLED')
  static const AssetStockModelOutcomeDtoOutcomeEnum CANCELLED =
      _$assetStockModelOutcomeDtoOutcomeEnum_CANCELLED;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const AssetStockModelOutcomeDtoOutcomeEnum INDETERMINATE =
      _$assetStockModelOutcomeDtoOutcomeEnum_INDETERMINATE;

  static Serializer<AssetStockModelOutcomeDtoOutcomeEnum> get serializer =>
      _$assetStockModelOutcomeDtoOutcomeEnumSerializer;

  const AssetStockModelOutcomeDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<AssetStockModelOutcomeDtoOutcomeEnum> get values =>
      _$assetStockModelOutcomeDtoOutcomeEnumValues;
  static AssetStockModelOutcomeDtoOutcomeEnum valueOf(String name) =>
      _$assetStockModelOutcomeDtoOutcomeEnumValueOf(name);
}
