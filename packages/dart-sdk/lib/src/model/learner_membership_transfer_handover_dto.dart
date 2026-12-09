//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_transfer_handover_dto.g.dart';

/// LearnerMembershipTransferHandoverDto
///
/// Properties:
/// * [step]
/// * [evidenceRef] - Opaque reference to the handover or counterpart confirmation evidence
/// * [intentId]
@BuiltValue()
abstract class LearnerMembershipTransferHandoverDto
    implements
        Built<
          LearnerMembershipTransferHandoverDto,
          LearnerMembershipTransferHandoverDtoBuilder
        > {
  @BuiltValueField(wireName: r'step')
  LearnerMembershipTransferHandoverDtoStepEnum get step;
  // enum stepEnum {  effective,  source_closed,  destination_enrolled,  destination_failed,  };

  /// Opaque reference to the handover or counterpart confirmation evidence
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LearnerMembershipTransferHandoverDto._();

  factory LearnerMembershipTransferHandoverDto([
    void updates(LearnerMembershipTransferHandoverDtoBuilder b),
  ]) = _$LearnerMembershipTransferHandoverDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipTransferHandoverDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipTransferHandoverDto> get serializer =>
      _$LearnerMembershipTransferHandoverDtoSerializer();
}

class _$LearnerMembershipTransferHandoverDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipTransferHandoverDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipTransferHandoverDto,
    _$LearnerMembershipTransferHandoverDto,
  ];

  @override
  final String wireName = r'LearnerMembershipTransferHandoverDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipTransferHandoverDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'step';
    yield serializers.serialize(
      object.step,
      specifiedType: const FullType(
        LearnerMembershipTransferHandoverDtoStepEnum,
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
    LearnerMembershipTransferHandoverDto object, {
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
    required LearnerMembershipTransferHandoverDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'step':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipTransferHandoverDtoStepEnum,
                    ),
                  )
                  as LearnerMembershipTransferHandoverDtoStepEnum;
          result.step = valueDes;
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
  LearnerMembershipTransferHandoverDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipTransferHandoverDtoBuilder();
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

class LearnerMembershipTransferHandoverDtoStepEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'effective')
  static const LearnerMembershipTransferHandoverDtoStepEnum effective =
      _$learnerMembershipTransferHandoverDtoStepEnum_effective;
  @BuiltValueEnumConst(wireName: r'source_closed')
  static const LearnerMembershipTransferHandoverDtoStepEnum sourceClosed =
      _$learnerMembershipTransferHandoverDtoStepEnum_sourceClosed;
  @BuiltValueEnumConst(wireName: r'destination_enrolled')
  static const LearnerMembershipTransferHandoverDtoStepEnum
  destinationEnrolled =
      _$learnerMembershipTransferHandoverDtoStepEnum_destinationEnrolled;
  @BuiltValueEnumConst(wireName: r'destination_failed')
  static const LearnerMembershipTransferHandoverDtoStepEnum destinationFailed =
      _$learnerMembershipTransferHandoverDtoStepEnum_destinationFailed;

  static Serializer<LearnerMembershipTransferHandoverDtoStepEnum>
  get serializer => _$learnerMembershipTransferHandoverDtoStepEnumSerializer;

  const LearnerMembershipTransferHandoverDtoStepEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipTransferHandoverDtoStepEnum> get values =>
      _$learnerMembershipTransferHandoverDtoStepEnumValues;
  static LearnerMembershipTransferHandoverDtoStepEnum valueOf(String name) =>
      _$learnerMembershipTransferHandoverDtoStepEnumValueOf(name);
}
