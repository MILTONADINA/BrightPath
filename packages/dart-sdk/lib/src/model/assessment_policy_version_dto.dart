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

part 'assessment_policy_version_dto.g.dart';

/// AssessmentPolicyVersionDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [version]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [roundingPolicy]
/// * [requiredTotal]
/// * [weights]
/// * [statusSemantics]
/// * [descriptorProfileKey]
@BuiltValue()
abstract class AssessmentPolicyVersionDto
    implements
        Built<AssessmentPolicyVersionDto, AssessmentPolicyVersionDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'effective_from')
  Date get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  Date? get effectiveTo;

  @BuiltValueField(wireName: r'rounding_policy')
  AssessmentPolicyVersionDtoRoundingPolicyEnum get roundingPolicy;
  // enum roundingPolicyEnum {  HALF_UP_2DP,  };

  @BuiltValueField(wireName: r'required_total')
  String get requiredTotal;

  @BuiltValueField(wireName: r'weights')
  BuiltList<AssessmentWeightDto> get weights;

  @BuiltValueField(wireName: r'status_semantics')
  JsonObject get statusSemantics;

  @BuiltValueField(wireName: r'descriptor_profile_key')
  String? get descriptorProfileKey;

  AssessmentPolicyVersionDto._();

  factory AssessmentPolicyVersionDto([
    void updates(AssessmentPolicyVersionDtoBuilder b),
  ]) = _$AssessmentPolicyVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentPolicyVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentPolicyVersionDto> get serializer =>
      _$AssessmentPolicyVersionDtoSerializer();
}

class _$AssessmentPolicyVersionDtoSerializer
    implements PrimitiveSerializer<AssessmentPolicyVersionDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentPolicyVersionDto,
    _$AssessmentPolicyVersionDto,
  ];

  @override
  final String wireName = r'AssessmentPolicyVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentPolicyVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(Date),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'rounding_policy';
    yield serializers.serialize(
      object.roundingPolicy,
      specifiedType: const FullType(
        AssessmentPolicyVersionDtoRoundingPolicyEnum,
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
    yield r'status_semantics';
    yield serializers.serialize(
      object.statusSemantics,
      specifiedType: const FullType(JsonObject),
    );
    yield r'descriptor_profile_key';
    yield object.descriptorProfileKey == null
        ? null
        : serializers.serialize(
            object.descriptorProfileKey,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentPolicyVersionDto object, {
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
    required AssessmentPolicyVersionDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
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
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'rounding_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssessmentPolicyVersionDtoRoundingPolicyEnum,
                    ),
                  )
                  as AssessmentPolicyVersionDtoRoundingPolicyEnum;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.descriptorProfileKey = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssessmentPolicyVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentPolicyVersionDtoBuilder();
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

class AssessmentPolicyVersionDtoRoundingPolicyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'HALF_UP_2DP')
  static const AssessmentPolicyVersionDtoRoundingPolicyEnum hALFUP2DP =
      _$assessmentPolicyVersionDtoRoundingPolicyEnum_hALFUP2DP;

  static Serializer<AssessmentPolicyVersionDtoRoundingPolicyEnum>
  get serializer => _$assessmentPolicyVersionDtoRoundingPolicyEnumSerializer;

  const AssessmentPolicyVersionDtoRoundingPolicyEnum._(String name)
    : super(name);

  static BuiltSet<AssessmentPolicyVersionDtoRoundingPolicyEnum> get values =>
      _$assessmentPolicyVersionDtoRoundingPolicyEnumValues;
  static AssessmentPolicyVersionDtoRoundingPolicyEnum valueOf(String name) =>
      _$assessmentPolicyVersionDtoRoundingPolicyEnumValueOf(name);
}
