//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'control_intent_response_dto.g.dart';

/// ControlIntentResponseDto
///
/// Properties:
/// * [outcome] - The intent resolved to the effect it originally committed; an inaccessible or unknown intent is a 404/403 refusal, never an empty body.
/// * [effectId] - Effect id written by the intent, for reconciliation.
/// * [generation] - Durable monotonic fence generation of the target after the effect; it advances by exactly one per committed write.
/// * [state] - Audit to_state of the intent: an activation state, or ADMITTED for an admission intent.
@BuiltValue()
abstract class ControlIntentResponseDto
    implements
        Built<ControlIntentResponseDto, ControlIntentResponseDtoBuilder> {
  /// The intent resolved to the effect it originally committed; an inaccessible or unknown intent is a 404/403 refusal, never an empty body.
  @BuiltValueField(wireName: r'outcome')
  ControlIntentResponseDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  REPLAYED,  };

  /// Effect id written by the intent, for reconciliation.
  @BuiltValueField(wireName: r'effect_id')
  String get effectId;

  /// Durable monotonic fence generation of the target after the effect; it advances by exactly one per committed write.
  @BuiltValueField(wireName: r'generation')
  num get generation;

  /// Audit to_state of the intent: an activation state, or ADMITTED for an admission intent.
  @BuiltValueField(wireName: r'state')
  ControlIntentResponseDtoStateEnum get state;
  // enum stateEnum {  DISABLED,  STAGED,  ENABLED,  SUSPENDED,  REVOKED,  EXPIRED,  SUPERSEDED,  ADMITTED,  COHORT_CHANGED,  };

  ControlIntentResponseDto._();

  factory ControlIntentResponseDto(
          [void updates(ControlIntentResponseDtoBuilder b)]) =
      _$ControlIntentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ControlIntentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ControlIntentResponseDto> get serializer =>
      _$ControlIntentResponseDtoSerializer();
}

class _$ControlIntentResponseDtoSerializer
    implements PrimitiveSerializer<ControlIntentResponseDto> {
  @override
  final Iterable<Type> types = const [
    ControlIntentResponseDto,
    _$ControlIntentResponseDto
  ];

  @override
  final String wireName = r'ControlIntentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ControlIntentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(ControlIntentResponseDtoOutcomeEnum),
    );
    yield r'effect_id';
    yield serializers.serialize(
      object.effectId,
      specifiedType: const FullType(String),
    );
    yield r'generation';
    yield serializers.serialize(
      object.generation,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(ControlIntentResponseDtoStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ControlIntentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ControlIntentResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ControlIntentResponseDtoOutcomeEnum),
          ) as ControlIntentResponseDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'effect_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectId = valueDes;
          break;
        case r'generation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.generation = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ControlIntentResponseDtoStateEnum),
          ) as ControlIntentResponseDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ControlIntentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ControlIntentResponseDtoBuilder();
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

class ControlIntentResponseDtoOutcomeEnum extends EnumClass {
  /// The intent resolved to the effect it originally committed; an inaccessible or unknown intent is a 404/403 refusal, never an empty body.
  @BuiltValueEnumConst(wireName: r'REPLAYED')
  static const ControlIntentResponseDtoOutcomeEnum REPLAYED =
      _$controlIntentResponseDtoOutcomeEnum_REPLAYED;

  static Serializer<ControlIntentResponseDtoOutcomeEnum> get serializer =>
      _$controlIntentResponseDtoOutcomeEnumSerializer;

  const ControlIntentResponseDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<ControlIntentResponseDtoOutcomeEnum> get values =>
      _$controlIntentResponseDtoOutcomeEnumValues;
  static ControlIntentResponseDtoOutcomeEnum valueOf(String name) =>
      _$controlIntentResponseDtoOutcomeEnumValueOf(name);
}

class ControlIntentResponseDtoStateEnum extends EnumClass {
  /// Audit to_state of the intent: an activation state, or ADMITTED for an admission intent.
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const ControlIntentResponseDtoStateEnum DISABLED =
      _$controlIntentResponseDtoStateEnum_DISABLED;

  /// Audit to_state of the intent: an activation state, or ADMITTED for an admission intent.
  @BuiltValueEnumConst(wireName: r'STAGED')
  static const ControlIntentResponseDtoStateEnum STAGED =
      _$controlIntentResponseDtoStateEnum_STAGED;

  /// Audit to_state of the intent: an activation state, or ADMITTED for an admission intent.
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const ControlIntentResponseDtoStateEnum ENABLED =
      _$controlIntentResponseDtoStateEnum_ENABLED;

  /// Audit to_state of the intent: an activation state, or ADMITTED for an admission intent.
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const ControlIntentResponseDtoStateEnum SUSPENDED =
      _$controlIntentResponseDtoStateEnum_SUSPENDED;

  /// Audit to_state of the intent: an activation state, or ADMITTED for an admission intent.
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const ControlIntentResponseDtoStateEnum REVOKED =
      _$controlIntentResponseDtoStateEnum_REVOKED;

  /// Audit to_state of the intent: an activation state, or ADMITTED for an admission intent.
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const ControlIntentResponseDtoStateEnum EXPIRED =
      _$controlIntentResponseDtoStateEnum_EXPIRED;

  /// Audit to_state of the intent: an activation state, or ADMITTED for an admission intent.
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const ControlIntentResponseDtoStateEnum SUPERSEDED =
      _$controlIntentResponseDtoStateEnum_SUPERSEDED;

  /// Audit to_state of the intent: an activation state, or ADMITTED for an admission intent.
  @BuiltValueEnumConst(wireName: r'ADMITTED')
  static const ControlIntentResponseDtoStateEnum ADMITTED =
      _$controlIntentResponseDtoStateEnum_ADMITTED;

  /// Audit to_state of the intent: an activation state, or ADMITTED for an admission intent.
  @BuiltValueEnumConst(wireName: r'COHORT_CHANGED')
  static const ControlIntentResponseDtoStateEnum COHORT_CHANGED =
      _$controlIntentResponseDtoStateEnum_COHORT_CHANGED;

  static Serializer<ControlIntentResponseDtoStateEnum> get serializer =>
      _$controlIntentResponseDtoStateEnumSerializer;

  const ControlIntentResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<ControlIntentResponseDtoStateEnum> get values =>
      _$controlIntentResponseDtoStateEnumValues;
  static ControlIntentResponseDtoStateEnum valueOf(String name) =>
      _$controlIntentResponseDtoStateEnumValueOf(name);
}
