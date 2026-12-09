//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_progression_decision_dto.g.dart';

/// TertiaryProgressionDecisionDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [learnerRef]
/// * [learnerUserId] - Learner principal, for the conflict check
/// * [kind]
/// * [outcomeCode] - Outcome code defined by the approved rule
/// * [ruleVersionId] - Exact approved standing rule (policy) version
/// * [evidence] - Calculated evidence: calculation_version, calculated_value, source_ref
/// * [reason]
/// * [supersedesId] - The decision this corrects (required once one exists)
@BuiltValue()
abstract class TertiaryProgressionDecisionDto
    implements
        Built<
          TertiaryProgressionDecisionDto,
          TertiaryProgressionDecisionDtoBuilder
        > {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'learner_ref')
  String get learnerRef;

  /// Learner principal, for the conflict check
  @BuiltValueField(wireName: r'learner_user_id')
  String? get learnerUserId;

  @BuiltValueField(wireName: r'kind')
  TertiaryProgressionDecisionDtoKindEnum get kind;
  // enum kindEnum {  STANDING,  PROBATION,  DISCONTINUATION,  };

  /// Outcome code defined by the approved rule
  @BuiltValueField(wireName: r'outcome_code')
  String get outcomeCode;

  /// Exact approved standing rule (policy) version
  @BuiltValueField(wireName: r'rule_version_id')
  String get ruleVersionId;

  /// Calculated evidence: calculation_version, calculated_value, source_ref
  @BuiltValueField(wireName: r'evidence')
  BuiltMap<String, JsonObject?> get evidence;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// The decision this corrects (required once one exists)
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  TertiaryProgressionDecisionDto._();

  factory TertiaryProgressionDecisionDto([
    void updates(TertiaryProgressionDecisionDtoBuilder b),
  ]) = _$TertiaryProgressionDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryProgressionDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryProgressionDecisionDto> get serializer =>
      _$TertiaryProgressionDecisionDtoSerializer();
}

class _$TertiaryProgressionDecisionDtoSerializer
    implements PrimitiveSerializer<TertiaryProgressionDecisionDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryProgressionDecisionDto,
    _$TertiaryProgressionDecisionDto,
  ];

  @override
  final String wireName = r'TertiaryProgressionDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryProgressionDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_ref';
    yield serializers.serialize(
      object.learnerRef,
      specifiedType: const FullType(String),
    );
    if (object.learnerUserId != null) {
      yield r'learner_user_id';
      yield serializers.serialize(
        object.learnerUserId,
        specifiedType: const FullType(String),
      );
    }
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(TertiaryProgressionDecisionDtoKindEnum),
    );
    yield r'outcome_code';
    yield serializers.serialize(
      object.outcomeCode,
      specifiedType: const FullType(String),
    );
    yield r'rule_version_id';
    yield serializers.serialize(
      object.ruleVersionId,
      specifiedType: const FullType(String),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryProgressionDecisionDto object, {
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
    required TertiaryProgressionDecisionDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'learner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerRef = valueDes;
          break;
        case r'learner_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerUserId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryProgressionDecisionDtoKindEnum,
                    ),
                  )
                  as TertiaryProgressionDecisionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'outcome_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcomeCode = valueDes;
          break;
        case r'rule_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ruleVersionId = valueDes;
          break;
        case r'evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.evidence.replace(valueDes);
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
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryProgressionDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryProgressionDecisionDtoBuilder();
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

class TertiaryProgressionDecisionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'STANDING')
  static const TertiaryProgressionDecisionDtoKindEnum STANDING =
      _$tertiaryProgressionDecisionDtoKindEnum_STANDING;
  @BuiltValueEnumConst(wireName: r'PROBATION')
  static const TertiaryProgressionDecisionDtoKindEnum PROBATION =
      _$tertiaryProgressionDecisionDtoKindEnum_PROBATION;
  @BuiltValueEnumConst(wireName: r'DISCONTINUATION')
  static const TertiaryProgressionDecisionDtoKindEnum DISCONTINUATION =
      _$tertiaryProgressionDecisionDtoKindEnum_DISCONTINUATION;

  static Serializer<TertiaryProgressionDecisionDtoKindEnum> get serializer =>
      _$tertiaryProgressionDecisionDtoKindEnumSerializer;

  const TertiaryProgressionDecisionDtoKindEnum._(String name) : super(name);

  static BuiltSet<TertiaryProgressionDecisionDtoKindEnum> get values =>
      _$tertiaryProgressionDecisionDtoKindEnumValues;
  static TertiaryProgressionDecisionDtoKindEnum valueOf(String name) =>
      _$tertiaryProgressionDecisionDtoKindEnumValueOf(name);
}
