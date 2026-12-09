//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'control_transition_response_dto.g.dart';

/// ControlTransitionResponseDto
///
/// Properties:
/// * [outcome] - COMMITTED: the edge was applied; REPLAYED: this intent already committed it; INDETERMINATE: a commit may have happened and could not be proven, so resolve it by intent.
/// * [state] - COMMITTED and REPLAYED: the activation state the edge reached.
/// * [generation] - Durable monotonic fence generation of the target after the effect; it advances by exactly one per committed write.
/// * [effectId] - COMMITTED and REPLAYED: effect id of the audit row.
/// * [intentId] - INDETERMINATE: the intent to resolve through GET intents/:intentId.
/// * [evidenceDigest] - INDETERMINATE from the durable effect store: digest of the exact document whose commit could not be proven. Not produced by this operation today; declared so the allow-list already covers the typed uncertain outcome.
@BuiltValue()
abstract class ControlTransitionResponseDto
    implements
        Built<
          ControlTransitionResponseDto,
          ControlTransitionResponseDtoBuilder
        > {
  /// COMMITTED: the edge was applied; REPLAYED: this intent already committed it; INDETERMINATE: a commit may have happened and could not be proven, so resolve it by intent.
  @BuiltValueField(wireName: r'outcome')
  ControlTransitionResponseDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  COMMITTED,  REPLAYED,  INDETERMINATE,  };

  /// COMMITTED and REPLAYED: the activation state the edge reached.
  @BuiltValueField(wireName: r'state')
  ControlTransitionResponseDtoStateEnum? get state;
  // enum stateEnum {  DISABLED,  STAGED,  ENABLED,  SUSPENDED,  REVOKED,  EXPIRED,  SUPERSEDED,  };

  /// Durable monotonic fence generation of the target after the effect; it advances by exactly one per committed write.
  @BuiltValueField(wireName: r'generation')
  num? get generation;

  /// COMMITTED and REPLAYED: effect id of the audit row.
  @BuiltValueField(wireName: r'effect_id')
  String? get effectId;

  /// INDETERMINATE: the intent to resolve through GET intents/:intentId.
  @BuiltValueField(wireName: r'intent_id')
  String? get intentId;

  /// INDETERMINATE from the durable effect store: digest of the exact document whose commit could not be proven. Not produced by this operation today; declared so the allow-list already covers the typed uncertain outcome.
  @BuiltValueField(wireName: r'evidence_digest')
  String? get evidenceDigest;

  ControlTransitionResponseDto._();

  factory ControlTransitionResponseDto([
    void updates(ControlTransitionResponseDtoBuilder b),
  ]) = _$ControlTransitionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ControlTransitionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ControlTransitionResponseDto> get serializer =>
      _$ControlTransitionResponseDtoSerializer();
}

class _$ControlTransitionResponseDtoSerializer
    implements PrimitiveSerializer<ControlTransitionResponseDto> {
  @override
  final Iterable<Type> types = const [
    ControlTransitionResponseDto,
    _$ControlTransitionResponseDto,
  ];

  @override
  final String wireName = r'ControlTransitionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ControlTransitionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(ControlTransitionResponseDtoOutcomeEnum),
    );
    if (object.state != null) {
      yield r'state';
      yield serializers.serialize(
        object.state,
        specifiedType: const FullType(ControlTransitionResponseDtoStateEnum),
      );
    }
    if (object.generation != null) {
      yield r'generation';
      yield serializers.serialize(
        object.generation,
        specifiedType: const FullType(num),
      );
    }
    if (object.effectId != null) {
      yield r'effect_id';
      yield serializers.serialize(
        object.effectId,
        specifiedType: const FullType(String),
      );
    }
    if (object.intentId != null) {
      yield r'intent_id';
      yield serializers.serialize(
        object.intentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.evidenceDigest != null) {
      yield r'evidence_digest';
      yield serializers.serialize(
        object.evidenceDigest,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ControlTransitionResponseDto object, {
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
    required ControlTransitionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ControlTransitionResponseDtoOutcomeEnum,
                    ),
                  )
                  as ControlTransitionResponseDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ControlTransitionResponseDtoStateEnum,
                    ),
                  )
                  as ControlTransitionResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'generation':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.generation = valueDes;
          break;
        case r'effect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectId = valueDes;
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
        case r'evidence_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ControlTransitionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ControlTransitionResponseDtoBuilder();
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

class ControlTransitionResponseDtoOutcomeEnum extends EnumClass {
  /// COMMITTED: the edge was applied; REPLAYED: this intent already committed it; INDETERMINATE: a commit may have happened and could not be proven, so resolve it by intent.
  @BuiltValueEnumConst(wireName: r'COMMITTED')
  static const ControlTransitionResponseDtoOutcomeEnum COMMITTED =
      _$controlTransitionResponseDtoOutcomeEnum_COMMITTED;

  /// COMMITTED: the edge was applied; REPLAYED: this intent already committed it; INDETERMINATE: a commit may have happened and could not be proven, so resolve it by intent.
  @BuiltValueEnumConst(wireName: r'REPLAYED')
  static const ControlTransitionResponseDtoOutcomeEnum REPLAYED =
      _$controlTransitionResponseDtoOutcomeEnum_REPLAYED;

  /// COMMITTED: the edge was applied; REPLAYED: this intent already committed it; INDETERMINATE: a commit may have happened and could not be proven, so resolve it by intent.
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const ControlTransitionResponseDtoOutcomeEnum INDETERMINATE =
      _$controlTransitionResponseDtoOutcomeEnum_INDETERMINATE;

  static Serializer<ControlTransitionResponseDtoOutcomeEnum> get serializer =>
      _$controlTransitionResponseDtoOutcomeEnumSerializer;

  const ControlTransitionResponseDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<ControlTransitionResponseDtoOutcomeEnum> get values =>
      _$controlTransitionResponseDtoOutcomeEnumValues;
  static ControlTransitionResponseDtoOutcomeEnum valueOf(String name) =>
      _$controlTransitionResponseDtoOutcomeEnumValueOf(name);
}

class ControlTransitionResponseDtoStateEnum extends EnumClass {
  /// COMMITTED and REPLAYED: the activation state the edge reached.
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const ControlTransitionResponseDtoStateEnum DISABLED =
      _$controlTransitionResponseDtoStateEnum_DISABLED;

  /// COMMITTED and REPLAYED: the activation state the edge reached.
  @BuiltValueEnumConst(wireName: r'STAGED')
  static const ControlTransitionResponseDtoStateEnum STAGED =
      _$controlTransitionResponseDtoStateEnum_STAGED;

  /// COMMITTED and REPLAYED: the activation state the edge reached.
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const ControlTransitionResponseDtoStateEnum ENABLED =
      _$controlTransitionResponseDtoStateEnum_ENABLED;

  /// COMMITTED and REPLAYED: the activation state the edge reached.
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const ControlTransitionResponseDtoStateEnum SUSPENDED =
      _$controlTransitionResponseDtoStateEnum_SUSPENDED;

  /// COMMITTED and REPLAYED: the activation state the edge reached.
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const ControlTransitionResponseDtoStateEnum REVOKED =
      _$controlTransitionResponseDtoStateEnum_REVOKED;

  /// COMMITTED and REPLAYED: the activation state the edge reached.
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const ControlTransitionResponseDtoStateEnum EXPIRED =
      _$controlTransitionResponseDtoStateEnum_EXPIRED;

  /// COMMITTED and REPLAYED: the activation state the edge reached.
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const ControlTransitionResponseDtoStateEnum SUPERSEDED =
      _$controlTransitionResponseDtoStateEnum_SUPERSEDED;

  static Serializer<ControlTransitionResponseDtoStateEnum> get serializer =>
      _$controlTransitionResponseDtoStateEnumSerializer;

  const ControlTransitionResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<ControlTransitionResponseDtoStateEnum> get values =>
      _$controlTransitionResponseDtoStateEnumValues;
  static ControlTransitionResponseDtoStateEnum valueOf(String name) =>
      _$controlTransitionResponseDtoStateEnumValueOf(name);
}
