//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_acceptance_dto.g.dart';

/// AssetJourneyAcceptanceDto
///
/// Properties:
/// * [organizationId] - School-leaf organization id
/// * [intentId] - Stable intent id; a retry reuses it
/// * [safetyInspectionRef]
/// * [inspectionOutcome]
/// * [condition]
/// * [baseCustodyVersion]
@BuiltValue()
abstract class AssetJourneyAcceptanceDto
    implements
        Built<AssetJourneyAcceptanceDto, AssetJourneyAcceptanceDtoBuilder> {
  /// School-leaf organization id
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'safetyInspectionRef')
  String get safetyInspectionRef;

  @BuiltValueField(wireName: r'inspectionOutcome')
  AssetJourneyAcceptanceDtoInspectionOutcomeEnum get inspectionOutcome;
  // enum inspectionOutcomeEnum {  PASSED,  FAILED,  };

  @BuiltValueField(wireName: r'condition')
  String get condition;

  @BuiltValueField(wireName: r'baseCustodyVersion')
  num get baseCustodyVersion;

  AssetJourneyAcceptanceDto._();

  factory AssetJourneyAcceptanceDto([
    void updates(AssetJourneyAcceptanceDtoBuilder b),
  ]) = _$AssetJourneyAcceptanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyAcceptanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyAcceptanceDto> get serializer =>
      _$AssetJourneyAcceptanceDtoSerializer();
}

class _$AssetJourneyAcceptanceDtoSerializer
    implements PrimitiveSerializer<AssetJourneyAcceptanceDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyAcceptanceDto,
    _$AssetJourneyAcceptanceDto,
  ];

  @override
  final String wireName = r'AssetJourneyAcceptanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyAcceptanceDto object, {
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
    yield r'safetyInspectionRef';
    yield serializers.serialize(
      object.safetyInspectionRef,
      specifiedType: const FullType(String),
    );
    yield r'inspectionOutcome';
    yield serializers.serialize(
      object.inspectionOutcome,
      specifiedType: const FullType(
        AssetJourneyAcceptanceDtoInspectionOutcomeEnum,
      ),
    );
    yield r'condition';
    yield serializers.serialize(
      object.condition,
      specifiedType: const FullType(String),
    );
    yield r'baseCustodyVersion';
    yield serializers.serialize(
      object.baseCustodyVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyAcceptanceDto object, {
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
    required AssetJourneyAcceptanceDtoBuilder result,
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
        case r'safetyInspectionRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.safetyInspectionRef = valueDes;
          break;
        case r'inspectionOutcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyAcceptanceDtoInspectionOutcomeEnum,
                    ),
                  )
                  as AssetJourneyAcceptanceDtoInspectionOutcomeEnum;
          result.inspectionOutcome = valueDes;
          break;
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.condition = valueDes;
          break;
        case r'baseCustodyVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseCustodyVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyAcceptanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyAcceptanceDtoBuilder();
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

class AssetJourneyAcceptanceDtoInspectionOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PASSED')
  static const AssetJourneyAcceptanceDtoInspectionOutcomeEnum PASSED =
      _$assetJourneyAcceptanceDtoInspectionOutcomeEnum_PASSED;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const AssetJourneyAcceptanceDtoInspectionOutcomeEnum FAILED =
      _$assetJourneyAcceptanceDtoInspectionOutcomeEnum_FAILED;

  static Serializer<AssetJourneyAcceptanceDtoInspectionOutcomeEnum>
  get serializer => _$assetJourneyAcceptanceDtoInspectionOutcomeEnumSerializer;

  const AssetJourneyAcceptanceDtoInspectionOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<AssetJourneyAcceptanceDtoInspectionOutcomeEnum> get values =>
      _$assetJourneyAcceptanceDtoInspectionOutcomeEnumValues;
  static AssetJourneyAcceptanceDtoInspectionOutcomeEnum valueOf(String name) =>
      _$assetJourneyAcceptanceDtoInspectionOutcomeEnumValueOf(name);
}
