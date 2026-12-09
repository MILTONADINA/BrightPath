//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_decision_view_dto.g.dart';

/// RecruitmentDecisionViewDto
///
/// Properties:
/// * [id]
/// * [applicationId]
/// * [applicationVersion]
/// * [criteriaRevision]
/// * [evidenceDigest]
/// * [outcome]
/// * [reasons] - The recorded source-linked reasons (JSON array of strings).
/// * [recordedAt]
@BuiltValue()
abstract class RecruitmentDecisionViewDto
    implements
        Built<RecruitmentDecisionViewDto, RecruitmentDecisionViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'application_version')
  num get applicationVersion;

  @BuiltValueField(wireName: r'criteria_revision')
  num get criteriaRevision;

  @BuiltValueField(wireName: r'evidence_digest')
  String get evidenceDigest;

  @BuiltValueField(wireName: r'outcome')
  RecruitmentDecisionViewDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  proceed,  decline,  };

  /// The recorded source-linked reasons (JSON array of strings).
  @BuiltValueField(wireName: r'reasons')
  BuiltList<String> get reasons;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  RecruitmentDecisionViewDto._();

  factory RecruitmentDecisionViewDto([
    void updates(RecruitmentDecisionViewDtoBuilder b),
  ]) = _$RecruitmentDecisionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentDecisionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentDecisionViewDto> get serializer =>
      _$RecruitmentDecisionViewDtoSerializer();
}

class _$RecruitmentDecisionViewDtoSerializer
    implements PrimitiveSerializer<RecruitmentDecisionViewDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentDecisionViewDto,
    _$RecruitmentDecisionViewDto,
  ];

  @override
  final String wireName = r'RecruitmentDecisionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentDecisionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'application_version';
    yield serializers.serialize(
      object.applicationVersion,
      specifiedType: const FullType(num),
    );
    yield r'criteria_revision';
    yield serializers.serialize(
      object.criteriaRevision,
      specifiedType: const FullType(num),
    );
    yield r'evidence_digest';
    yield serializers.serialize(
      object.evidenceDigest,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(RecruitmentDecisionViewDtoOutcomeEnum),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentDecisionViewDto object, {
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
    required RecruitmentDecisionViewDtoBuilder result,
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
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
          break;
        case r'application_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.applicationVersion = valueDes;
          break;
        case r'criteria_revision':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.criteriaRevision = valueDes;
          break;
        case r'evidence_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceDigest = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentDecisionViewDtoOutcomeEnum,
                    ),
                  )
                  as RecruitmentDecisionViewDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reasons.replace(valueDes);
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentDecisionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentDecisionViewDtoBuilder();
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

class RecruitmentDecisionViewDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'proceed')
  static const RecruitmentDecisionViewDtoOutcomeEnum proceed =
      _$recruitmentDecisionViewDtoOutcomeEnum_proceed;
  @BuiltValueEnumConst(wireName: r'decline')
  static const RecruitmentDecisionViewDtoOutcomeEnum decline =
      _$recruitmentDecisionViewDtoOutcomeEnum_decline;

  static Serializer<RecruitmentDecisionViewDtoOutcomeEnum> get serializer =>
      _$recruitmentDecisionViewDtoOutcomeEnumSerializer;

  const RecruitmentDecisionViewDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<RecruitmentDecisionViewDtoOutcomeEnum> get values =>
      _$recruitmentDecisionViewDtoOutcomeEnumValues;
  static RecruitmentDecisionViewDtoOutcomeEnum valueOf(String name) =>
      _$recruitmentDecisionViewDtoOutcomeEnumValueOf(name);
}
