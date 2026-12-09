//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_fault_dto.g.dart';

/// AssetJourneyFaultDto
///
/// Properties:
/// * [organizationId] - School-leaf organization id
/// * [intentId] - Stable intent id; a retry reuses it
/// * [assetId]
/// * [risk]
/// * [description]
@BuiltValue()
abstract class AssetJourneyFaultDto
    implements Built<AssetJourneyFaultDto, AssetJourneyFaultDtoBuilder> {
  /// School-leaf organization id
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'assetId')
  String get assetId;

  @BuiltValueField(wireName: r'risk')
  AssetJourneyFaultDtoRiskEnum get risk;
  // enum riskEnum {  LOW,  MEDIUM,  HIGH,  CRITICAL,  };

  @BuiltValueField(wireName: r'description')
  String get description;

  AssetJourneyFaultDto._();

  factory AssetJourneyFaultDto([void updates(AssetJourneyFaultDtoBuilder b)]) =
      _$AssetJourneyFaultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyFaultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyFaultDto> get serializer =>
      _$AssetJourneyFaultDtoSerializer();
}

class _$AssetJourneyFaultDtoSerializer
    implements PrimitiveSerializer<AssetJourneyFaultDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyFaultDto,
    _$AssetJourneyFaultDto,
  ];

  @override
  final String wireName = r'AssetJourneyFaultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyFaultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'assetId';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'risk';
    yield serializers.serialize(
      object.risk,
      specifiedType: const FullType(AssetJourneyFaultDtoRiskEnum),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyFaultDto object, {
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
    required AssetJourneyFaultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'assetId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetId = valueDes;
          break;
        case r'risk':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetJourneyFaultDtoRiskEnum),
                  )
                  as AssetJourneyFaultDtoRiskEnum;
          result.risk = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyFaultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyFaultDtoBuilder();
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

class AssetJourneyFaultDtoRiskEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LOW')
  static const AssetJourneyFaultDtoRiskEnum LOW =
      _$assetJourneyFaultDtoRiskEnum_LOW;
  @BuiltValueEnumConst(wireName: r'MEDIUM')
  static const AssetJourneyFaultDtoRiskEnum MEDIUM =
      _$assetJourneyFaultDtoRiskEnum_MEDIUM;
  @BuiltValueEnumConst(wireName: r'HIGH')
  static const AssetJourneyFaultDtoRiskEnum HIGH =
      _$assetJourneyFaultDtoRiskEnum_HIGH;
  @BuiltValueEnumConst(wireName: r'CRITICAL')
  static const AssetJourneyFaultDtoRiskEnum CRITICAL =
      _$assetJourneyFaultDtoRiskEnum_CRITICAL;

  static Serializer<AssetJourneyFaultDtoRiskEnum> get serializer =>
      _$assetJourneyFaultDtoRiskEnumSerializer;

  const AssetJourneyFaultDtoRiskEnum._(String name) : super(name);

  static BuiltSet<AssetJourneyFaultDtoRiskEnum> get values =>
      _$assetJourneyFaultDtoRiskEnumValues;
  static AssetJourneyFaultDtoRiskEnum valueOf(String name) =>
      _$assetJourneyFaultDtoRiskEnumValueOf(name);
}
