//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_disposal_correction_dto.g.dart';

/// AssetJourneyDisposalCorrectionDto
///
/// Properties:
/// * [organizationId] - School-leaf organization id
/// * [intentId] - Stable intent id; a retry reuses it
/// * [classification]
/// * [valueAmount]
/// * [valueCurrency]
/// * [accountingRef]
/// * [reason]
@BuiltValue()
abstract class AssetJourneyDisposalCorrectionDto
    implements
        Built<
          AssetJourneyDisposalCorrectionDto,
          AssetJourneyDisposalCorrectionDtoBuilder
        > {
  /// School-leaf organization id
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'classification')
  AssetJourneyDisposalCorrectionDtoClassificationEnum? get classification;
  // enum classificationEnum {  TRANSFER,  SALE,  DONATION,  DESTRUCTION,  };

  @BuiltValueField(wireName: r'valueAmount')
  String? get valueAmount;

  @BuiltValueField(wireName: r'valueCurrency')
  String? get valueCurrency;

  @BuiltValueField(wireName: r'accountingRef')
  String get accountingRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  AssetJourneyDisposalCorrectionDto._();

  factory AssetJourneyDisposalCorrectionDto([
    void updates(AssetJourneyDisposalCorrectionDtoBuilder b),
  ]) = _$AssetJourneyDisposalCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyDisposalCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyDisposalCorrectionDto> get serializer =>
      _$AssetJourneyDisposalCorrectionDtoSerializer();
}

class _$AssetJourneyDisposalCorrectionDtoSerializer
    implements PrimitiveSerializer<AssetJourneyDisposalCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyDisposalCorrectionDto,
    _$AssetJourneyDisposalCorrectionDto,
  ];

  @override
  final String wireName = r'AssetJourneyDisposalCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyDisposalCorrectionDto object, {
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
    if (object.classification != null) {
      yield r'classification';
      yield serializers.serialize(
        object.classification,
        specifiedType: const FullType(
          AssetJourneyDisposalCorrectionDtoClassificationEnum,
        ),
      );
    }
    if (object.valueAmount != null) {
      yield r'valueAmount';
      yield serializers.serialize(
        object.valueAmount,
        specifiedType: const FullType(String),
      );
    }
    if (object.valueCurrency != null) {
      yield r'valueCurrency';
      yield serializers.serialize(
        object.valueCurrency,
        specifiedType: const FullType(String),
      );
    }
    yield r'accountingRef';
    yield serializers.serialize(
      object.accountingRef,
      specifiedType: const FullType(String),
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
    AssetJourneyDisposalCorrectionDto object, {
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
    required AssetJourneyDisposalCorrectionDtoBuilder result,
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
        case r'classification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyDisposalCorrectionDtoClassificationEnum,
                    ),
                  )
                  as AssetJourneyDisposalCorrectionDtoClassificationEnum;
          result.classification = valueDes;
          break;
        case r'valueAmount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.valueAmount = valueDes;
          break;
        case r'valueCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.valueCurrency = valueDes;
          break;
        case r'accountingRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accountingRef = valueDes;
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
  AssetJourneyDisposalCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyDisposalCorrectionDtoBuilder();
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

class AssetJourneyDisposalCorrectionDtoClassificationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'TRANSFER')
  static const AssetJourneyDisposalCorrectionDtoClassificationEnum TRANSFER =
      _$assetJourneyDisposalCorrectionDtoClassificationEnum_TRANSFER;
  @BuiltValueEnumConst(wireName: r'SALE')
  static const AssetJourneyDisposalCorrectionDtoClassificationEnum SALE =
      _$assetJourneyDisposalCorrectionDtoClassificationEnum_SALE;
  @BuiltValueEnumConst(wireName: r'DONATION')
  static const AssetJourneyDisposalCorrectionDtoClassificationEnum DONATION =
      _$assetJourneyDisposalCorrectionDtoClassificationEnum_DONATION;
  @BuiltValueEnumConst(wireName: r'DESTRUCTION')
  static const AssetJourneyDisposalCorrectionDtoClassificationEnum DESTRUCTION =
      _$assetJourneyDisposalCorrectionDtoClassificationEnum_DESTRUCTION;

  static Serializer<AssetJourneyDisposalCorrectionDtoClassificationEnum>
  get serializer =>
      _$assetJourneyDisposalCorrectionDtoClassificationEnumSerializer;

  const AssetJourneyDisposalCorrectionDtoClassificationEnum._(String name)
    : super(name);

  static BuiltSet<AssetJourneyDisposalCorrectionDtoClassificationEnum>
  get values => _$assetJourneyDisposalCorrectionDtoClassificationEnumValues;
  static AssetJourneyDisposalCorrectionDtoClassificationEnum valueOf(
    String name,
  ) => _$assetJourneyDisposalCorrectionDtoClassificationEnumValueOf(name);
}
