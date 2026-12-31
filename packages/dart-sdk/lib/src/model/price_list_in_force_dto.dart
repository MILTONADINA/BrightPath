//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'price_list_in_force_dto.g.dart';

/// PriceListInForceDto
///
/// Properties:
/// * [status]
/// * [priceList]
/// * [regionMap]
/// * [trialTerms]
@BuiltValue()
abstract class PriceListInForceDto
    implements Built<PriceListInForceDto, PriceListInForceDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  PriceListInForceDtoStatusEnum get status;
  // enum statusEnum {  available,  unavailable,  };

  @BuiltValueField(wireName: r'price_list')
  JsonObject? get priceList;

  @BuiltValueField(wireName: r'region_map')
  JsonObject? get regionMap;

  @BuiltValueField(wireName: r'trial_terms')
  JsonObject? get trialTerms;

  PriceListInForceDto._();

  factory PriceListInForceDto([void updates(PriceListInForceDtoBuilder b)]) =
      _$PriceListInForceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PriceListInForceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PriceListInForceDto> get serializer =>
      _$PriceListInForceDtoSerializer();
}

class _$PriceListInForceDtoSerializer
    implements PrimitiveSerializer<PriceListInForceDto> {
  @override
  final Iterable<Type> types = const [
    PriceListInForceDto,
    _$PriceListInForceDto
  ];

  @override
  final String wireName = r'PriceListInForceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PriceListInForceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(PriceListInForceDtoStatusEnum),
    );
    yield r'price_list';
    yield object.priceList == null
        ? null
        : serializers.serialize(
            object.priceList,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'region_map';
    yield object.regionMap == null
        ? null
        : serializers.serialize(
            object.regionMap,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'trial_terms';
    yield object.trialTerms == null
        ? null
        : serializers.serialize(
            object.trialTerms,
            specifiedType: const FullType.nullable(JsonObject),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PriceListInForceDto object, {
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
    required PriceListInForceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PriceListInForceDtoStatusEnum),
          ) as PriceListInForceDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'price_list':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.priceList = valueDes;
          break;
        case r'region_map':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.regionMap = valueDes;
          break;
        case r'trial_terms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.trialTerms = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PriceListInForceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PriceListInForceDtoBuilder();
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

class PriceListInForceDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'available')
  static const PriceListInForceDtoStatusEnum available =
      _$priceListInForceDtoStatusEnum_available;
  @BuiltValueEnumConst(wireName: r'unavailable')
  static const PriceListInForceDtoStatusEnum unavailable =
      _$priceListInForceDtoStatusEnum_unavailable;

  static Serializer<PriceListInForceDtoStatusEnum> get serializer =>
      _$priceListInForceDtoStatusEnumSerializer;

  const PriceListInForceDtoStatusEnum._(String name) : super(name);

  static BuiltSet<PriceListInForceDtoStatusEnum> get values =>
      _$priceListInForceDtoStatusEnumValues;
  static PriceListInForceDtoStatusEnum valueOf(String name) =>
      _$priceListInForceDtoStatusEnumValueOf(name);
}
