//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'award_projection_response_dto.g.dart';

/// AwardProjectionResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [decisionId]
/// * [intentId]
/// * [outcome]
/// * [awardCode]
/// * [ruleVersionNo]
/// * [audience]
/// * [projectionNo]
/// * [withheldReason]
/// * [published]
/// * [createdBy]
/// * [createdAt]
@BuiltValue()
abstract class AwardProjectionResponseDto
    implements
        Built<AwardProjectionResponseDto, AwardProjectionResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  AwardProjectionResponseDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  recognised,  withheld,  };

  @BuiltValueField(wireName: r'award_code')
  String get awardCode;

  @BuiltValueField(wireName: r'rule_version_no')
  num get ruleVersionNo;

  @BuiltValueField(wireName: r'audience')
  AwardProjectionResponseDtoAudienceEnum get audience;
  // enum audienceEnum {  issuer_transcript,  };

  @BuiltValueField(wireName: r'projection_no')
  num get projectionNo;

  @BuiltValueField(wireName: r'withheld_reason')
  AwardProjectionResponseDtoWithheldReasonEnum? get withheldReason;
  // enum withheldReasonEnum {  no_approved_award,  consent_not_granted,  };

  @BuiltValueField(wireName: r'published')
  bool get published;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AwardProjectionResponseDto._();

  factory AwardProjectionResponseDto([
    void updates(AwardProjectionResponseDtoBuilder b),
  ]) = _$AwardProjectionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AwardProjectionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AwardProjectionResponseDto> get serializer =>
      _$AwardProjectionResponseDtoSerializer();
}

class _$AwardProjectionResponseDtoSerializer
    implements PrimitiveSerializer<AwardProjectionResponseDto> {
  @override
  final Iterable<Type> types = const [
    AwardProjectionResponseDto,
    _$AwardProjectionResponseDto,
  ];

  @override
  final String wireName = r'AwardProjectionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AwardProjectionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'decision_id';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(AwardProjectionResponseDtoOutcomeEnum),
    );
    yield r'award_code';
    yield serializers.serialize(
      object.awardCode,
      specifiedType: const FullType(String),
    );
    yield r'rule_version_no';
    yield serializers.serialize(
      object.ruleVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(AwardProjectionResponseDtoAudienceEnum),
    );
    yield r'projection_no';
    yield serializers.serialize(
      object.projectionNo,
      specifiedType: const FullType(num),
    );
    yield r'withheld_reason';
    yield object.withheldReason == null
        ? null
        : serializers.serialize(
            object.withheldReason,
            specifiedType: const FullType.nullable(
              AwardProjectionResponseDtoWithheldReasonEnum,
            ),
          );
    yield r'published';
    yield serializers.serialize(
      object.published,
      specifiedType: const FullType(bool),
    );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AwardProjectionResponseDto object, {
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
    required AwardProjectionResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionId = valueDes;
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AwardProjectionResponseDtoOutcomeEnum,
                    ),
                  )
                  as AwardProjectionResponseDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'award_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardCode = valueDes;
          break;
        case r'rule_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.ruleVersionNo = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AwardProjectionResponseDtoAudienceEnum,
                    ),
                  )
                  as AwardProjectionResponseDtoAudienceEnum;
          result.audience = valueDes;
          break;
        case r'projection_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.projectionNo = valueDes;
          break;
        case r'withheld_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AwardProjectionResponseDtoWithheldReasonEnum,
                    ),
                  )
                  as AwardProjectionResponseDtoWithheldReasonEnum?;
          if (valueDes == null) continue;
          result.withheldReason = valueDes;
          break;
        case r'published':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.published = valueDes;
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AwardProjectionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AwardProjectionResponseDtoBuilder();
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

class AwardProjectionResponseDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'recognised')
  static const AwardProjectionResponseDtoOutcomeEnum recognised =
      _$awardProjectionResponseDtoOutcomeEnum_recognised;
  @BuiltValueEnumConst(wireName: r'withheld')
  static const AwardProjectionResponseDtoOutcomeEnum withheld =
      _$awardProjectionResponseDtoOutcomeEnum_withheld;

  static Serializer<AwardProjectionResponseDtoOutcomeEnum> get serializer =>
      _$awardProjectionResponseDtoOutcomeEnumSerializer;

  const AwardProjectionResponseDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<AwardProjectionResponseDtoOutcomeEnum> get values =>
      _$awardProjectionResponseDtoOutcomeEnumValues;
  static AwardProjectionResponseDtoOutcomeEnum valueOf(String name) =>
      _$awardProjectionResponseDtoOutcomeEnumValueOf(name);
}

class AwardProjectionResponseDtoAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'issuer_transcript')
  static const AwardProjectionResponseDtoAudienceEnum issuerTranscript =
      _$awardProjectionResponseDtoAudienceEnum_issuerTranscript;

  static Serializer<AwardProjectionResponseDtoAudienceEnum> get serializer =>
      _$awardProjectionResponseDtoAudienceEnumSerializer;

  const AwardProjectionResponseDtoAudienceEnum._(String name) : super(name);

  static BuiltSet<AwardProjectionResponseDtoAudienceEnum> get values =>
      _$awardProjectionResponseDtoAudienceEnumValues;
  static AwardProjectionResponseDtoAudienceEnum valueOf(String name) =>
      _$awardProjectionResponseDtoAudienceEnumValueOf(name);
}

class AwardProjectionResponseDtoWithheldReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'no_approved_award')
  static const AwardProjectionResponseDtoWithheldReasonEnum noApprovedAward =
      _$awardProjectionResponseDtoWithheldReasonEnum_noApprovedAward;
  @BuiltValueEnumConst(wireName: r'consent_not_granted')
  static const AwardProjectionResponseDtoWithheldReasonEnum consentNotGranted =
      _$awardProjectionResponseDtoWithheldReasonEnum_consentNotGranted;

  static Serializer<AwardProjectionResponseDtoWithheldReasonEnum>
  get serializer => _$awardProjectionResponseDtoWithheldReasonEnumSerializer;

  const AwardProjectionResponseDtoWithheldReasonEnum._(String name)
    : super(name);

  static BuiltSet<AwardProjectionResponseDtoWithheldReasonEnum> get values =>
      _$awardProjectionResponseDtoWithheldReasonEnumValues;
  static AwardProjectionResponseDtoWithheldReasonEnum valueOf(String name) =>
      _$awardProjectionResponseDtoWithheldReasonEnumValueOf(name);
}
