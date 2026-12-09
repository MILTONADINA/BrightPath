//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_aid_appeal_decision_dto.g.dart';

/// FinanceAdjustmentsAidAppealDecisionDto
///
/// Properties:
/// * [intentId]
/// * [outcome]
/// * [reason]
@BuiltValue()
abstract class FinanceAdjustmentsAidAppealDecisionDto
    implements
        Built<
          FinanceAdjustmentsAidAppealDecisionDto,
          FinanceAdjustmentsAidAppealDecisionDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  FinanceAdjustmentsAidAppealDecisionDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  upheld,  overturned,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  FinanceAdjustmentsAidAppealDecisionDto._();

  factory FinanceAdjustmentsAidAppealDecisionDto([
    void updates(FinanceAdjustmentsAidAppealDecisionDtoBuilder b),
  ]) = _$FinanceAdjustmentsAidAppealDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsAidAppealDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsAidAppealDecisionDto> get serializer =>
      _$FinanceAdjustmentsAidAppealDecisionDtoSerializer();
}

class _$FinanceAdjustmentsAidAppealDecisionDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsAidAppealDecisionDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsAidAppealDecisionDto,
    _$FinanceAdjustmentsAidAppealDecisionDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsAidAppealDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsAidAppealDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        FinanceAdjustmentsAidAppealDecisionDtoOutcomeEnum,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsAidAppealDecisionDto object, {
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
    required FinanceAdjustmentsAidAppealDecisionDtoBuilder result,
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsAidAppealDecisionDtoOutcomeEnum,
                    ),
                  )
                  as FinanceAdjustmentsAidAppealDecisionDtoOutcomeEnum;
          result.outcome = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsAidAppealDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsAidAppealDecisionDtoBuilder();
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

class FinanceAdjustmentsAidAppealDecisionDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const FinanceAdjustmentsAidAppealDecisionDtoOutcomeEnum upheld =
      _$financeAdjustmentsAidAppealDecisionDtoOutcomeEnum_upheld;
  @BuiltValueEnumConst(wireName: r'overturned')
  static const FinanceAdjustmentsAidAppealDecisionDtoOutcomeEnum overturned =
      _$financeAdjustmentsAidAppealDecisionDtoOutcomeEnum_overturned;

  static Serializer<FinanceAdjustmentsAidAppealDecisionDtoOutcomeEnum>
  get serializer =>
      _$financeAdjustmentsAidAppealDecisionDtoOutcomeEnumSerializer;

  const FinanceAdjustmentsAidAppealDecisionDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsAidAppealDecisionDtoOutcomeEnum>
  get values => _$financeAdjustmentsAidAppealDecisionDtoOutcomeEnumValues;
  static FinanceAdjustmentsAidAppealDecisionDtoOutcomeEnum valueOf(
    String name,
  ) => _$financeAdjustmentsAidAppealDecisionDtoOutcomeEnumValueOf(name);
}
