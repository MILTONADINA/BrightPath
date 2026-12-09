//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_authority_action_dto.g.dart';

/// ResearchAuthorityActionDto
///
/// Properties:
/// * [action]
/// * [allowed]
/// * [missing] - Every separate decision still missing
/// * [pendingDecision] - The decision the pending state waits for
@BuiltValue()
abstract class ResearchAuthorityActionDto
    implements
        Built<ResearchAuthorityActionDto, ResearchAuthorityActionDtoBuilder> {
  @BuiltValueField(wireName: r'action')
  ResearchAuthorityActionDtoActionEnum get action;
  // enum actionEnum {  collect_participant_data,  disclose_ip,  supervise,  examine,  award_competency,  attest_employer,  grant_award,  };

  @BuiltValueField(wireName: r'allowed')
  bool get allowed;

  /// Every separate decision still missing
  @BuiltValueField(wireName: r'missing')
  BuiltList<ResearchAuthorityActionDtoMissingEnum> get missing;
  // enum missingEnum {  proposal,  ethics,  safety,  supervision,  examination,  ip_disclosure,  competency,  employer_attestation,  award,  };

  /// The decision the pending state waits for
  @BuiltValueField(wireName: r'pending_decision')
  ResearchAuthorityActionDtoPendingDecisionEnum? get pendingDecision;
  // enum pendingDecisionEnum {  proposal,  ethics,  safety,  supervision,  examination,  ip_disclosure,  competency,  employer_attestation,  award,  };

  ResearchAuthorityActionDto._();

  factory ResearchAuthorityActionDto([
    void updates(ResearchAuthorityActionDtoBuilder b),
  ]) = _$ResearchAuthorityActionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchAuthorityActionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchAuthorityActionDto> get serializer =>
      _$ResearchAuthorityActionDtoSerializer();
}

class _$ResearchAuthorityActionDtoSerializer
    implements PrimitiveSerializer<ResearchAuthorityActionDto> {
  @override
  final Iterable<Type> types = const [
    ResearchAuthorityActionDto,
    _$ResearchAuthorityActionDto,
  ];

  @override
  final String wireName = r'ResearchAuthorityActionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchAuthorityActionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(ResearchAuthorityActionDtoActionEnum),
    );
    yield r'allowed';
    yield serializers.serialize(
      object.allowed,
      specifiedType: const FullType(bool),
    );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [
        FullType(ResearchAuthorityActionDtoMissingEnum),
      ]),
    );
    yield r'pending_decision';
    yield object.pendingDecision == null
        ? null
        : serializers.serialize(
            object.pendingDecision,
            specifiedType: const FullType.nullable(
              ResearchAuthorityActionDtoPendingDecisionEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchAuthorityActionDto object, {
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
    required ResearchAuthorityActionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ResearchAuthorityActionDtoActionEnum,
                    ),
                  )
                  as ResearchAuthorityActionDtoActionEnum;
          result.action = valueDes;
          break;
        case r'allowed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allowed = valueDes;
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ResearchAuthorityActionDtoMissingEnum),
                    ]),
                  )
                  as BuiltList<ResearchAuthorityActionDtoMissingEnum>;
          result.missing.replace(valueDes);
          break;
        case r'pending_decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      ResearchAuthorityActionDtoPendingDecisionEnum,
                    ),
                  )
                  as ResearchAuthorityActionDtoPendingDecisionEnum?;
          if (valueDes == null) continue;
          result.pendingDecision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchAuthorityActionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchAuthorityActionDtoBuilder();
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

class ResearchAuthorityActionDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'collect_participant_data')
  static const ResearchAuthorityActionDtoActionEnum collectParticipantData =
      _$researchAuthorityActionDtoActionEnum_collectParticipantData;
  @BuiltValueEnumConst(wireName: r'disclose_ip')
  static const ResearchAuthorityActionDtoActionEnum discloseIp =
      _$researchAuthorityActionDtoActionEnum_discloseIp;
  @BuiltValueEnumConst(wireName: r'supervise')
  static const ResearchAuthorityActionDtoActionEnum supervise =
      _$researchAuthorityActionDtoActionEnum_supervise;
  @BuiltValueEnumConst(wireName: r'examine')
  static const ResearchAuthorityActionDtoActionEnum examine =
      _$researchAuthorityActionDtoActionEnum_examine;
  @BuiltValueEnumConst(wireName: r'award_competency')
  static const ResearchAuthorityActionDtoActionEnum awardCompetency =
      _$researchAuthorityActionDtoActionEnum_awardCompetency;
  @BuiltValueEnumConst(wireName: r'attest_employer')
  static const ResearchAuthorityActionDtoActionEnum attestEmployer =
      _$researchAuthorityActionDtoActionEnum_attestEmployer;
  @BuiltValueEnumConst(wireName: r'grant_award')
  static const ResearchAuthorityActionDtoActionEnum grantAward =
      _$researchAuthorityActionDtoActionEnum_grantAward;

  static Serializer<ResearchAuthorityActionDtoActionEnum> get serializer =>
      _$researchAuthorityActionDtoActionEnumSerializer;

  const ResearchAuthorityActionDtoActionEnum._(String name) : super(name);

  static BuiltSet<ResearchAuthorityActionDtoActionEnum> get values =>
      _$researchAuthorityActionDtoActionEnumValues;
  static ResearchAuthorityActionDtoActionEnum valueOf(String name) =>
      _$researchAuthorityActionDtoActionEnumValueOf(name);
}

class ResearchAuthorityActionDtoMissingEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'proposal')
  static const ResearchAuthorityActionDtoMissingEnum proposal =
      _$researchAuthorityActionDtoMissingEnum_proposal;
  @BuiltValueEnumConst(wireName: r'ethics')
  static const ResearchAuthorityActionDtoMissingEnum ethics =
      _$researchAuthorityActionDtoMissingEnum_ethics;
  @BuiltValueEnumConst(wireName: r'safety')
  static const ResearchAuthorityActionDtoMissingEnum safety =
      _$researchAuthorityActionDtoMissingEnum_safety;
  @BuiltValueEnumConst(wireName: r'supervision')
  static const ResearchAuthorityActionDtoMissingEnum supervision =
      _$researchAuthorityActionDtoMissingEnum_supervision;
  @BuiltValueEnumConst(wireName: r'examination')
  static const ResearchAuthorityActionDtoMissingEnum examination =
      _$researchAuthorityActionDtoMissingEnum_examination;
  @BuiltValueEnumConst(wireName: r'ip_disclosure')
  static const ResearchAuthorityActionDtoMissingEnum ipDisclosure =
      _$researchAuthorityActionDtoMissingEnum_ipDisclosure;
  @BuiltValueEnumConst(wireName: r'competency')
  static const ResearchAuthorityActionDtoMissingEnum competency =
      _$researchAuthorityActionDtoMissingEnum_competency;
  @BuiltValueEnumConst(wireName: r'employer_attestation')
  static const ResearchAuthorityActionDtoMissingEnum employerAttestation =
      _$researchAuthorityActionDtoMissingEnum_employerAttestation;
  @BuiltValueEnumConst(wireName: r'award')
  static const ResearchAuthorityActionDtoMissingEnum award =
      _$researchAuthorityActionDtoMissingEnum_award;

  static Serializer<ResearchAuthorityActionDtoMissingEnum> get serializer =>
      _$researchAuthorityActionDtoMissingEnumSerializer;

  const ResearchAuthorityActionDtoMissingEnum._(String name) : super(name);

  static BuiltSet<ResearchAuthorityActionDtoMissingEnum> get values =>
      _$researchAuthorityActionDtoMissingEnumValues;
  static ResearchAuthorityActionDtoMissingEnum valueOf(String name) =>
      _$researchAuthorityActionDtoMissingEnumValueOf(name);
}

class ResearchAuthorityActionDtoPendingDecisionEnum extends EnumClass {
  /// The decision the pending state waits for
  @BuiltValueEnumConst(wireName: r'proposal')
  static const ResearchAuthorityActionDtoPendingDecisionEnum proposal =
      _$researchAuthorityActionDtoPendingDecisionEnum_proposal;

  /// The decision the pending state waits for
  @BuiltValueEnumConst(wireName: r'ethics')
  static const ResearchAuthorityActionDtoPendingDecisionEnum ethics =
      _$researchAuthorityActionDtoPendingDecisionEnum_ethics;

  /// The decision the pending state waits for
  @BuiltValueEnumConst(wireName: r'safety')
  static const ResearchAuthorityActionDtoPendingDecisionEnum safety =
      _$researchAuthorityActionDtoPendingDecisionEnum_safety;

  /// The decision the pending state waits for
  @BuiltValueEnumConst(wireName: r'supervision')
  static const ResearchAuthorityActionDtoPendingDecisionEnum supervision =
      _$researchAuthorityActionDtoPendingDecisionEnum_supervision;

  /// The decision the pending state waits for
  @BuiltValueEnumConst(wireName: r'examination')
  static const ResearchAuthorityActionDtoPendingDecisionEnum examination =
      _$researchAuthorityActionDtoPendingDecisionEnum_examination;

  /// The decision the pending state waits for
  @BuiltValueEnumConst(wireName: r'ip_disclosure')
  static const ResearchAuthorityActionDtoPendingDecisionEnum ipDisclosure =
      _$researchAuthorityActionDtoPendingDecisionEnum_ipDisclosure;

  /// The decision the pending state waits for
  @BuiltValueEnumConst(wireName: r'competency')
  static const ResearchAuthorityActionDtoPendingDecisionEnum competency =
      _$researchAuthorityActionDtoPendingDecisionEnum_competency;

  /// The decision the pending state waits for
  @BuiltValueEnumConst(wireName: r'employer_attestation')
  static const ResearchAuthorityActionDtoPendingDecisionEnum
  employerAttestation =
      _$researchAuthorityActionDtoPendingDecisionEnum_employerAttestation;

  /// The decision the pending state waits for
  @BuiltValueEnumConst(wireName: r'award')
  static const ResearchAuthorityActionDtoPendingDecisionEnum award =
      _$researchAuthorityActionDtoPendingDecisionEnum_award;

  static Serializer<ResearchAuthorityActionDtoPendingDecisionEnum>
  get serializer => _$researchAuthorityActionDtoPendingDecisionEnumSerializer;

  const ResearchAuthorityActionDtoPendingDecisionEnum._(String name)
    : super(name);

  static BuiltSet<ResearchAuthorityActionDtoPendingDecisionEnum> get values =>
      _$researchAuthorityActionDtoPendingDecisionEnumValues;
  static ResearchAuthorityActionDtoPendingDecisionEnum valueOf(String name) =>
      _$researchAuthorityActionDtoPendingDecisionEnumValueOf(name);
}
