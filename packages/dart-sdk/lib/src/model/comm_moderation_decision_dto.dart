//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_decision_dto.g.dart';

/// CommModerationDecisionDto
///
/// Properties:
/// * [intentId] - Idempotency key for this step
/// * [reasons] - Plain-language reasons recorded with the step
/// * [outcome]
@BuiltValue()
abstract class CommModerationDecisionDto
    implements
        Built<CommModerationDecisionDto, CommModerationDecisionDtoBuilder> {
  /// Idempotency key for this step
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Plain-language reasons recorded with the step
  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  @BuiltValueField(wireName: r'outcome')
  CommModerationDecisionDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  violation,  no_violation,  };

  CommModerationDecisionDto._();

  factory CommModerationDecisionDto([
    void updates(CommModerationDecisionDtoBuilder b),
  ]) = _$CommModerationDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationDecisionDto> get serializer =>
      _$CommModerationDecisionDtoSerializer();
}

class _$CommModerationDecisionDtoSerializer
    implements PrimitiveSerializer<CommModerationDecisionDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationDecisionDto,
    _$CommModerationDecisionDto,
  ];

  @override
  final String wireName = r'CommModerationDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(CommModerationDecisionDtoOutcomeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationDecisionDto object, {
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
    required CommModerationDecisionDtoBuilder result,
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
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasons = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommModerationDecisionDtoOutcomeEnum,
                    ),
                  )
                  as CommModerationDecisionDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommModerationDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationDecisionDtoBuilder();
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

class CommModerationDecisionDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'violation')
  static const CommModerationDecisionDtoOutcomeEnum violation =
      _$commModerationDecisionDtoOutcomeEnum_violation;
  @BuiltValueEnumConst(wireName: r'no_violation')
  static const CommModerationDecisionDtoOutcomeEnum noViolation =
      _$commModerationDecisionDtoOutcomeEnum_noViolation;

  static Serializer<CommModerationDecisionDtoOutcomeEnum> get serializer =>
      _$commModerationDecisionDtoOutcomeEnumSerializer;

  const CommModerationDecisionDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<CommModerationDecisionDtoOutcomeEnum> get values =>
      _$commModerationDecisionDtoOutcomeEnumValues;
  static CommModerationDecisionDtoOutcomeEnum valueOf(String name) =>
      _$commModerationDecisionDtoOutcomeEnumValueOf(name);
}
