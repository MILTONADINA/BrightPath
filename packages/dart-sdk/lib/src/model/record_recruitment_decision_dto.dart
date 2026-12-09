//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_recruitment_decision_dto.g.dart';

/// RecordRecruitmentDecisionDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same decision.
/// * [applicationVersion] - The application version reviewed.
/// * [criteriaRevision] - The published requisition revision whose criteria were used.
/// * [evidenceDigest] - SHA-256 of the application evidence the reviewer saw.
/// * [outcome]
/// * [reasons] - Source-linked reasons; at least one.
@BuiltValue()
abstract class RecordRecruitmentDecisionDto
    implements
        Built<
          RecordRecruitmentDecisionDto,
          RecordRecruitmentDecisionDtoBuilder
        > {
  /// Client intent id; a replay returns the same decision.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The application version reviewed.
  @BuiltValueField(wireName: r'application_version')
  num get applicationVersion;

  /// The published requisition revision whose criteria were used.
  @BuiltValueField(wireName: r'criteria_revision')
  num get criteriaRevision;

  /// SHA-256 of the application evidence the reviewer saw.
  @BuiltValueField(wireName: r'evidence_digest')
  String get evidenceDigest;

  @BuiltValueField(wireName: r'outcome')
  RecordRecruitmentDecisionDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  proceed,  decline,  };

  /// Source-linked reasons; at least one.
  @BuiltValueField(wireName: r'reasons')
  BuiltList<String> get reasons;

  RecordRecruitmentDecisionDto._();

  factory RecordRecruitmentDecisionDto([
    void updates(RecordRecruitmentDecisionDtoBuilder b),
  ]) = _$RecordRecruitmentDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordRecruitmentDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordRecruitmentDecisionDto> get serializer =>
      _$RecordRecruitmentDecisionDtoSerializer();
}

class _$RecordRecruitmentDecisionDtoSerializer
    implements PrimitiveSerializer<RecordRecruitmentDecisionDto> {
  @override
  final Iterable<Type> types = const [
    RecordRecruitmentDecisionDto,
    _$RecordRecruitmentDecisionDto,
  ];

  @override
  final String wireName = r'RecordRecruitmentDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordRecruitmentDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
      specifiedType: const FullType(RecordRecruitmentDecisionDtoOutcomeEnum),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordRecruitmentDecisionDto object, {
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
    required RecordRecruitmentDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
                      RecordRecruitmentDecisionDtoOutcomeEnum,
                    ),
                  )
                  as RecordRecruitmentDecisionDtoOutcomeEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordRecruitmentDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordRecruitmentDecisionDtoBuilder();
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

class RecordRecruitmentDecisionDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'proceed')
  static const RecordRecruitmentDecisionDtoOutcomeEnum proceed =
      _$recordRecruitmentDecisionDtoOutcomeEnum_proceed;
  @BuiltValueEnumConst(wireName: r'decline')
  static const RecordRecruitmentDecisionDtoOutcomeEnum decline =
      _$recordRecruitmentDecisionDtoOutcomeEnum_decline;

  static Serializer<RecordRecruitmentDecisionDtoOutcomeEnum> get serializer =>
      _$recordRecruitmentDecisionDtoOutcomeEnumSerializer;

  const RecordRecruitmentDecisionDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<RecordRecruitmentDecisionDtoOutcomeEnum> get values =>
      _$recordRecruitmentDecisionDtoOutcomeEnumValues;
  static RecordRecruitmentDecisionDtoOutcomeEnum valueOf(String name) =>
      _$recordRecruitmentDecisionDtoOutcomeEnumValueOf(name);
}
