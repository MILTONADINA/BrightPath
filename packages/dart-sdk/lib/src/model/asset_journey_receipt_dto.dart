//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_receipt_dto.g.dart';

/// AssetJourneyReceiptDto
///
/// Properties:
/// * [organizationId] - School-leaf organization id
/// * [intentId] - Stable intent id; a retry reuses it
/// * [commitmentId]
/// * [deliveryRef] - Delivery note reference
/// * [deliveredQuantity]
/// * [refusedQuantity]
/// * [refusalReason]
/// * [unit]
/// * [excessPolicy]
/// * [excessReason]
/// * [receivedAt]
@BuiltValue()
abstract class AssetJourneyReceiptDto
    implements Built<AssetJourneyReceiptDto, AssetJourneyReceiptDtoBuilder> {
  /// School-leaf organization id
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'commitmentId')
  String get commitmentId;

  /// Delivery note reference
  @BuiltValueField(wireName: r'deliveryRef')
  String get deliveryRef;

  @BuiltValueField(wireName: r'deliveredQuantity')
  String get deliveredQuantity;

  @BuiltValueField(wireName: r'refusedQuantity')
  String? get refusedQuantity;

  @BuiltValueField(wireName: r'refusalReason')
  String? get refusalReason;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  @BuiltValueField(wireName: r'excessPolicy')
  AssetJourneyReceiptDtoExcessPolicyEnum? get excessPolicy;
  // enum excessPolicyEnum {  REFUSE,  ACCEPT_EXCESS,  };

  @BuiltValueField(wireName: r'excessReason')
  String? get excessReason;

  @BuiltValueField(wireName: r'receivedAt')
  DateTime get receivedAt;

  AssetJourneyReceiptDto._();

  factory AssetJourneyReceiptDto([
    void updates(AssetJourneyReceiptDtoBuilder b),
  ]) = _$AssetJourneyReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyReceiptDtoBuilder b) => b
    ..excessPolicy = AssetJourneyReceiptDtoExcessPolicyEnum.valueOf('REFUSE');

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyReceiptDto> get serializer =>
      _$AssetJourneyReceiptDtoSerializer();
}

class _$AssetJourneyReceiptDtoSerializer
    implements PrimitiveSerializer<AssetJourneyReceiptDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyReceiptDto,
    _$AssetJourneyReceiptDto,
  ];

  @override
  final String wireName = r'AssetJourneyReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyReceiptDto object, {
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
    yield r'commitmentId';
    yield serializers.serialize(
      object.commitmentId,
      specifiedType: const FullType(String),
    );
    yield r'deliveryRef';
    yield serializers.serialize(
      object.deliveryRef,
      specifiedType: const FullType(String),
    );
    yield r'deliveredQuantity';
    yield serializers.serialize(
      object.deliveredQuantity,
      specifiedType: const FullType(String),
    );
    if (object.refusedQuantity != null) {
      yield r'refusedQuantity';
      yield serializers.serialize(
        object.refusedQuantity,
        specifiedType: const FullType(String),
      );
    }
    if (object.refusalReason != null) {
      yield r'refusalReason';
      yield serializers.serialize(
        object.refusalReason,
        specifiedType: const FullType(String),
      );
    }
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
    if (object.excessPolicy != null) {
      yield r'excessPolicy';
      yield serializers.serialize(
        object.excessPolicy,
        specifiedType: const FullType(AssetJourneyReceiptDtoExcessPolicyEnum),
      );
    }
    if (object.excessReason != null) {
      yield r'excessReason';
      yield serializers.serialize(
        object.excessReason,
        specifiedType: const FullType(String),
      );
    }
    yield r'receivedAt';
    yield serializers.serialize(
      object.receivedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyReceiptDto object, {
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
    required AssetJourneyReceiptDtoBuilder result,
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
        case r'commitmentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.commitmentId = valueDes;
          break;
        case r'deliveryRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deliveryRef = valueDes;
          break;
        case r'deliveredQuantity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deliveredQuantity = valueDes;
          break;
        case r'refusedQuantity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.refusedQuantity = valueDes;
          break;
        case r'refusalReason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.refusalReason = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unit = valueDes;
          break;
        case r'excessPolicy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyReceiptDtoExcessPolicyEnum,
                    ),
                  )
                  as AssetJourneyReceiptDtoExcessPolicyEnum;
          result.excessPolicy = valueDes;
          break;
        case r'excessReason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.excessReason = valueDes;
          break;
        case r'receivedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.receivedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyReceiptDtoBuilder();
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

class AssetJourneyReceiptDtoExcessPolicyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REFUSE')
  static const AssetJourneyReceiptDtoExcessPolicyEnum REFUSE =
      _$assetJourneyReceiptDtoExcessPolicyEnum_REFUSE;
  @BuiltValueEnumConst(wireName: r'ACCEPT_EXCESS')
  static const AssetJourneyReceiptDtoExcessPolicyEnum ACCEPT_EXCESS =
      _$assetJourneyReceiptDtoExcessPolicyEnum_ACCEPT_EXCESS;

  static Serializer<AssetJourneyReceiptDtoExcessPolicyEnum> get serializer =>
      _$assetJourneyReceiptDtoExcessPolicyEnumSerializer;

  const AssetJourneyReceiptDtoExcessPolicyEnum._(String name) : super(name);

  static BuiltSet<AssetJourneyReceiptDtoExcessPolicyEnum> get values =>
      _$assetJourneyReceiptDtoExcessPolicyEnumValues;
  static AssetJourneyReceiptDtoExcessPolicyEnum valueOf(String name) =>
      _$assetJourneyReceiptDtoExcessPolicyEnumValueOf(name);
}
