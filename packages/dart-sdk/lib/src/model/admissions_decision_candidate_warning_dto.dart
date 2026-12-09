//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_decision_candidate_warning_dto.g.dart';

/// AdmissionsDecisionCandidateWarningDto
///
/// Properties:
/// * [evaluated] - False when no reviewed candidate source exists; nothing was guessed
/// * [status]
/// * [candidateApplicationIds] - Candidate application ids only; never merged or linked
@BuiltValue()
abstract class AdmissionsDecisionCandidateWarningDto
    implements
        Built<
          AdmissionsDecisionCandidateWarningDto,
          AdmissionsDecisionCandidateWarningDtoBuilder
        > {
  /// False when no reviewed candidate source exists; nothing was guessed
  @BuiltValueField(wireName: r'evaluated')
  bool get evaluated;

  @BuiltValueField(wireName: r'status')
  AdmissionsDecisionCandidateWarningDtoStatusEnum get status;
  // enum statusEnum {  NO_CANDIDATE_SOURCE,  NO_CANDIDATES,  CANDIDATES_PRESENT,  };

  /// Candidate application ids only; never merged or linked
  @BuiltValueField(wireName: r'candidate_application_ids')
  BuiltList<String> get candidateApplicationIds;

  AdmissionsDecisionCandidateWarningDto._();

  factory AdmissionsDecisionCandidateWarningDto([
    void updates(AdmissionsDecisionCandidateWarningDtoBuilder b),
  ]) = _$AdmissionsDecisionCandidateWarningDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsDecisionCandidateWarningDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsDecisionCandidateWarningDto> get serializer =>
      _$AdmissionsDecisionCandidateWarningDtoSerializer();
}

class _$AdmissionsDecisionCandidateWarningDtoSerializer
    implements PrimitiveSerializer<AdmissionsDecisionCandidateWarningDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsDecisionCandidateWarningDto,
    _$AdmissionsDecisionCandidateWarningDto,
  ];

  @override
  final String wireName = r'AdmissionsDecisionCandidateWarningDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsDecisionCandidateWarningDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'evaluated';
    yield serializers.serialize(
      object.evaluated,
      specifiedType: const FullType(bool),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        AdmissionsDecisionCandidateWarningDtoStatusEnum,
      ),
    );
    yield r'candidate_application_ids';
    yield serializers.serialize(
      object.candidateApplicationIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsDecisionCandidateWarningDto object, {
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
    required AdmissionsDecisionCandidateWarningDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'evaluated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.evaluated = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsDecisionCandidateWarningDtoStatusEnum,
                    ),
                  )
                  as AdmissionsDecisionCandidateWarningDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'candidate_application_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.candidateApplicationIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsDecisionCandidateWarningDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsDecisionCandidateWarningDtoBuilder();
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

class AdmissionsDecisionCandidateWarningDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NO_CANDIDATE_SOURCE')
  static const AdmissionsDecisionCandidateWarningDtoStatusEnum
  NO_CANDIDATE_SOURCE =
      _$admissionsDecisionCandidateWarningDtoStatusEnum_NO_CANDIDATE_SOURCE;
  @BuiltValueEnumConst(wireName: r'NO_CANDIDATES')
  static const AdmissionsDecisionCandidateWarningDtoStatusEnum NO_CANDIDATES =
      _$admissionsDecisionCandidateWarningDtoStatusEnum_NO_CANDIDATES;
  @BuiltValueEnumConst(wireName: r'CANDIDATES_PRESENT')
  static const AdmissionsDecisionCandidateWarningDtoStatusEnum
  CANDIDATES_PRESENT =
      _$admissionsDecisionCandidateWarningDtoStatusEnum_CANDIDATES_PRESENT;

  static Serializer<AdmissionsDecisionCandidateWarningDtoStatusEnum>
  get serializer => _$admissionsDecisionCandidateWarningDtoStatusEnumSerializer;

  const AdmissionsDecisionCandidateWarningDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsDecisionCandidateWarningDtoStatusEnum> get values =>
      _$admissionsDecisionCandidateWarningDtoStatusEnumValues;
  static AdmissionsDecisionCandidateWarningDtoStatusEnum valueOf(String name) =>
      _$admissionsDecisionCandidateWarningDtoStatusEnumValueOf(name);
}
