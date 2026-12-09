//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_transfer_decision_dto.g.dart';

/// LearnerMembershipTransferDecisionDto
///
/// Properties:
/// * [decision]
/// * [evidenceRef] - Opaque reference to the decision evidence or authority
/// * [intentId]
@BuiltValue()
abstract class LearnerMembershipTransferDecisionDto
    implements
        Built<
          LearnerMembershipTransferDecisionDto,
          LearnerMembershipTransferDecisionDtoBuilder
        > {
  @BuiltValueField(wireName: r'decision')
  LearnerMembershipTransferDecisionDtoDecisionEnum get decision;
  // enum decisionEnum {  approve,  refuse,  };

  /// Opaque reference to the decision evidence or authority
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LearnerMembershipTransferDecisionDto._();

  factory LearnerMembershipTransferDecisionDto([
    void updates(LearnerMembershipTransferDecisionDtoBuilder b),
  ]) = _$LearnerMembershipTransferDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipTransferDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipTransferDecisionDto> get serializer =>
      _$LearnerMembershipTransferDecisionDtoSerializer();
}

class _$LearnerMembershipTransferDecisionDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipTransferDecisionDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipTransferDecisionDto,
    _$LearnerMembershipTransferDecisionDto,
  ];

  @override
  final String wireName = r'LearnerMembershipTransferDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipTransferDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(
        LearnerMembershipTransferDecisionDtoDecisionEnum,
      ),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipTransferDecisionDto object, {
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
    required LearnerMembershipTransferDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferDecisionDtoDecisionEnum,
                    ),
                  )
                  as LearnerMembershipTransferDecisionDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipTransferDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipTransferDecisionDtoBuilder();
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

class LearnerMembershipTransferDecisionDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approve')
  static const LearnerMembershipTransferDecisionDtoDecisionEnum approve =
      _$learnerMembershipTransferDecisionDtoDecisionEnum_approve;
  @BuiltValueEnumConst(wireName: r'refuse')
  static const LearnerMembershipTransferDecisionDtoDecisionEnum refuse =
      _$learnerMembershipTransferDecisionDtoDecisionEnum_refuse;

  static Serializer<LearnerMembershipTransferDecisionDtoDecisionEnum>
  get serializer =>
      _$learnerMembershipTransferDecisionDtoDecisionEnumSerializer;

  const LearnerMembershipTransferDecisionDtoDecisionEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferDecisionDtoDecisionEnum>
  get values => _$learnerMembershipTransferDecisionDtoDecisionEnumValues;
  static LearnerMembershipTransferDecisionDtoDecisionEnum valueOf(
    String name,
  ) => _$learnerMembershipTransferDecisionDtoDecisionEnumValueOf(name);
}
