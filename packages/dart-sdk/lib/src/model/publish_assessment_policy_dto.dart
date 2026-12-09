//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/assessment_weight_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_assessment_policy_dto.g.dart';

/// PublishAssessmentPolicyDto
///
/// Properties:
/// * [organizationId] - School leaf (ADR-006)
/// * [effectiveFrom]
/// * [roundingPolicy]
/// * [requiredTotal] - Required weight total, decimal string
/// * [weights]
/// * [statusSemantics] - Explicit treatment per status (absent, exempt, accommodated, not_assessed): \"EXCLUDED\" or omitted (refused)
/// * [descriptorProfileKey] - Profile key of the school letter/descriptor mapping (O-02-2)
/// * [intentId] - Stable intent id; binds the effect (INV-CONC-006)
@BuiltValue()
abstract class PublishAssessmentPolicyDto
    implements
        Built<PublishAssessmentPolicyDto, PublishAssessmentPolicyDtoBuilder> {
  /// School leaf (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'effective_from')
  Date get effectiveFrom;

  @BuiltValueField(wireName: r'rounding_policy')
  PublishAssessmentPolicyDtoRoundingPolicyEnum get roundingPolicy;
  // enum roundingPolicyEnum {  HALF_UP_2DP,  };

  /// Required weight total, decimal string
  @BuiltValueField(wireName: r'required_total')
  String get requiredTotal;

  @BuiltValueField(wireName: r'weights')
  BuiltList<AssessmentWeightDto> get weights;

  /// Explicit treatment per status (absent, exempt, accommodated, not_assessed): \"EXCLUDED\" or omitted (refused)
  @BuiltValueField(wireName: r'status_semantics')
  JsonObject? get statusSemantics;

  /// Profile key of the school letter/descriptor mapping (O-02-2)
  @BuiltValueField(wireName: r'descriptor_profile_key')
  String? get descriptorProfileKey;

  /// Stable intent id; binds the effect (INV-CONC-006)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishAssessmentPolicyDto._();

  factory PublishAssessmentPolicyDto([
    void updates(PublishAssessmentPolicyDtoBuilder b),
  ]) = _$PublishAssessmentPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishAssessmentPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishAssessmentPolicyDto> get serializer =>
      _$PublishAssessmentPolicyDtoSerializer();
}

class _$PublishAssessmentPolicyDtoSerializer
    implements PrimitiveSerializer<PublishAssessmentPolicyDto> {
  @override
  final Iterable<Type> types = const [
    PublishAssessmentPolicyDto,
    _$PublishAssessmentPolicyDto,
  ];

  @override
  final String wireName = r'PublishAssessmentPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishAssessmentPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(Date),
    );
    yield r'rounding_policy';
    yield serializers.serialize(
      object.roundingPolicy,
      specifiedType: const FullType(
        PublishAssessmentPolicyDtoRoundingPolicyEnum,
      ),
    );
    yield r'required_total';
    yield serializers.serialize(
      object.requiredTotal,
      specifiedType: const FullType(String),
    );
    yield r'weights';
    yield serializers.serialize(
      object.weights,
      specifiedType: const FullType(BuiltList, [FullType(AssessmentWeightDto)]),
    );
    if (object.statusSemantics != null) {
      yield r'status_semantics';
      yield serializers.serialize(
        object.statusSemantics,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.descriptorProfileKey != null) {
      yield r'descriptor_profile_key';
      yield serializers.serialize(
        object.descriptorProfileKey,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishAssessmentPolicyDto object, {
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
    required PublishAssessmentPolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.effectiveFrom = valueDes;
          break;
        case r'rounding_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PublishAssessmentPolicyDtoRoundingPolicyEnum,
                    ),
                  )
                  as PublishAssessmentPolicyDtoRoundingPolicyEnum;
          result.roundingPolicy = valueDes;
          break;
        case r'required_total':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requiredTotal = valueDes;
          break;
        case r'weights':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssessmentWeightDto),
                    ]),
                  )
                  as BuiltList<AssessmentWeightDto>;
          result.weights.replace(valueDes);
          break;
        case r'status_semantics':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.statusSemantics = valueDes;
          break;
        case r'descriptor_profile_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.descriptorProfileKey = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishAssessmentPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishAssessmentPolicyDtoBuilder();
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

class PublishAssessmentPolicyDtoRoundingPolicyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'HALF_UP_2DP')
  static const PublishAssessmentPolicyDtoRoundingPolicyEnum hALFUP2DP =
      _$publishAssessmentPolicyDtoRoundingPolicyEnum_hALFUP2DP;

  static Serializer<PublishAssessmentPolicyDtoRoundingPolicyEnum>
  get serializer => _$publishAssessmentPolicyDtoRoundingPolicyEnumSerializer;

  const PublishAssessmentPolicyDtoRoundingPolicyEnum._(String name)
    : super(name);

  static BuiltSet<PublishAssessmentPolicyDtoRoundingPolicyEnum> get values =>
      _$publishAssessmentPolicyDtoRoundingPolicyEnumValues;
  static PublishAssessmentPolicyDtoRoundingPolicyEnum valueOf(String name) =>
      _$publishAssessmentPolicyDtoRoundingPolicyEnumValueOf(name);
}
