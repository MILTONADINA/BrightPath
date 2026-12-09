//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_allegation_decision_dto.g.dart';

/// RecordAllegationDecisionDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay yields one decision
/// * [allegationId] - The allegation of this hearing's incident
/// * [decision]
/// * [reasons] - Reasons for this allegation decision
/// * [proofStandardMet] - Whether the approved proof standard is met for this allegation
/// * [dissent] - A recorded dissenting view, if any
@BuiltValue()
abstract class RecordAllegationDecisionDto
    implements
        Built<RecordAllegationDecisionDto, RecordAllegationDecisionDtoBuilder> {
  /// Client-generated intent id; a replay yields one decision
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The allegation of this hearing's incident
  @BuiltValueField(wireName: r'allegation_id')
  String get allegationId;

  @BuiltValueField(wireName: r'decision')
  RecordAllegationDecisionDtoDecisionEnum get decision;
  // enum decisionEnum {  substantiated,  not_substantiated,  dismissed,  };

  /// Reasons for this allegation decision
  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  /// Whether the approved proof standard is met for this allegation
  @BuiltValueField(wireName: r'proof_standard_met')
  bool get proofStandardMet;

  /// A recorded dissenting view, if any
  @BuiltValueField(wireName: r'dissent')
  String? get dissent;

  RecordAllegationDecisionDto._();

  factory RecordAllegationDecisionDto([
    void updates(RecordAllegationDecisionDtoBuilder b),
  ]) = _$RecordAllegationDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordAllegationDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordAllegationDecisionDto> get serializer =>
      _$RecordAllegationDecisionDtoSerializer();
}

class _$RecordAllegationDecisionDtoSerializer
    implements PrimitiveSerializer<RecordAllegationDecisionDto> {
  @override
  final Iterable<Type> types = const [
    RecordAllegationDecisionDto,
    _$RecordAllegationDecisionDto,
  ];

  @override
  final String wireName = r'RecordAllegationDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordAllegationDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'allegation_id';
    yield serializers.serialize(
      object.allegationId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(RecordAllegationDecisionDtoDecisionEnum),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(String),
    );
    yield r'proof_standard_met';
    yield serializers.serialize(
      object.proofStandardMet,
      specifiedType: const FullType(bool),
    );
    if (object.dissent != null) {
      yield r'dissent';
      yield serializers.serialize(
        object.dissent,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordAllegationDecisionDto object, {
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
    required RecordAllegationDecisionDtoBuilder result,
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
        case r'allegation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.allegationId = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordAllegationDecisionDtoDecisionEnum,
                    ),
                  )
                  as RecordAllegationDecisionDtoDecisionEnum;
          result.decision = valueDes;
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
        case r'proof_standard_met':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.proofStandardMet = valueDes;
          break;
        case r'dissent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dissent = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordAllegationDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordAllegationDecisionDtoBuilder();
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

class RecordAllegationDecisionDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'substantiated')
  static const RecordAllegationDecisionDtoDecisionEnum substantiated =
      _$recordAllegationDecisionDtoDecisionEnum_substantiated;
  @BuiltValueEnumConst(wireName: r'not_substantiated')
  static const RecordAllegationDecisionDtoDecisionEnum notSubstantiated =
      _$recordAllegationDecisionDtoDecisionEnum_notSubstantiated;
  @BuiltValueEnumConst(wireName: r'dismissed')
  static const RecordAllegationDecisionDtoDecisionEnum dismissed =
      _$recordAllegationDecisionDtoDecisionEnum_dismissed;

  static Serializer<RecordAllegationDecisionDtoDecisionEnum> get serializer =>
      _$recordAllegationDecisionDtoDecisionEnumSerializer;

  const RecordAllegationDecisionDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<RecordAllegationDecisionDtoDecisionEnum> get values =>
      _$recordAllegationDecisionDtoDecisionEnumValues;
  static RecordAllegationDecisionDtoDecisionEnum valueOf(String name) =>
      _$recordAllegationDecisionDtoDecisionEnumValueOf(name);
}
