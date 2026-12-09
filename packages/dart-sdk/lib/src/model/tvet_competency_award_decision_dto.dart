//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_award_decision_dto.g.dart';

/// TvetCompetencyAwardDecisionDto
///
/// Properties:
/// * [organizationId]
/// * [intentId]
/// * [programId]
/// * [ruleVersionId]
/// * [decision]
/// * [reason]
/// * [baseDecisionId] - Latest decision id, or null for the first
@BuiltValue()
abstract class TvetCompetencyAwardDecisionDto
    implements
        Built<
          TvetCompetencyAwardDecisionDto,
          TvetCompetencyAwardDecisionDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'program_id')
  String get programId;

  @BuiltValueField(wireName: r'rule_version_id')
  String get ruleVersionId;

  @BuiltValueField(wireName: r'decision')
  TvetCompetencyAwardDecisionDtoDecisionEnum get decision;
  // enum decisionEnum {  award,  refuse,  withdraw,  correct,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Latest decision id, or null for the first
  @BuiltValueField(wireName: r'base_decision_id')
  String? get baseDecisionId;

  TvetCompetencyAwardDecisionDto._();

  factory TvetCompetencyAwardDecisionDto([
    void updates(TvetCompetencyAwardDecisionDtoBuilder b),
  ]) = _$TvetCompetencyAwardDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyAwardDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyAwardDecisionDto> get serializer =>
      _$TvetCompetencyAwardDecisionDtoSerializer();
}

class _$TvetCompetencyAwardDecisionDtoSerializer
    implements PrimitiveSerializer<TvetCompetencyAwardDecisionDto> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyAwardDecisionDto,
    _$TvetCompetencyAwardDecisionDto,
  ];

  @override
  final String wireName = r'TvetCompetencyAwardDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyAwardDecisionDto object, {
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
    yield r'program_id';
    yield serializers.serialize(
      object.programId,
      specifiedType: const FullType(String),
    );
    yield r'rule_version_id';
    yield serializers.serialize(
      object.ruleVersionId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(TvetCompetencyAwardDecisionDtoDecisionEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.baseDecisionId != null) {
      yield r'base_decision_id';
      yield serializers.serialize(
        object.baseDecisionId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyAwardDecisionDto object, {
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
    required TvetCompetencyAwardDecisionDtoBuilder result,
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
        case r'program_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programId = valueDes;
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
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetCompetencyAwardDecisionDtoDecisionEnum,
                    ),
                  )
                  as TvetCompetencyAwardDecisionDtoDecisionEnum;
          result.decision = valueDes;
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
        case r'base_decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.baseDecisionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyAwardDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyAwardDecisionDtoBuilder();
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

class TvetCompetencyAwardDecisionDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'award')
  static const TvetCompetencyAwardDecisionDtoDecisionEnum award =
      _$tvetCompetencyAwardDecisionDtoDecisionEnum_award;
  @BuiltValueEnumConst(wireName: r'refuse')
  static const TvetCompetencyAwardDecisionDtoDecisionEnum refuse =
      _$tvetCompetencyAwardDecisionDtoDecisionEnum_refuse;
  @BuiltValueEnumConst(wireName: r'withdraw')
  static const TvetCompetencyAwardDecisionDtoDecisionEnum withdraw =
      _$tvetCompetencyAwardDecisionDtoDecisionEnum_withdraw;
  @BuiltValueEnumConst(wireName: r'correct')
  static const TvetCompetencyAwardDecisionDtoDecisionEnum correct =
      _$tvetCompetencyAwardDecisionDtoDecisionEnum_correct;

  static Serializer<TvetCompetencyAwardDecisionDtoDecisionEnum>
  get serializer => _$tvetCompetencyAwardDecisionDtoDecisionEnumSerializer;

  const TvetCompetencyAwardDecisionDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<TvetCompetencyAwardDecisionDtoDecisionEnum> get values =>
      _$tvetCompetencyAwardDecisionDtoDecisionEnumValues;
  static TvetCompetencyAwardDecisionDtoDecisionEnum valueOf(String name) =>
      _$tvetCompetencyAwardDecisionDtoDecisionEnumValueOf(name);
}
