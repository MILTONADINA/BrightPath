//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_aid_decision_dto.g.dart';

/// FinanceAdjustmentsAidDecisionDto
///
/// Properties:
/// * [intentId]
/// * [applicationId]
/// * [outcome]
/// * [award] - 0 for decline
/// * [reason]
/// * [noticeRef] - Notice reference sent to the applicant
@BuiltValue()
abstract class FinanceAdjustmentsAidDecisionDto
    implements
        Built<
          FinanceAdjustmentsAidDecisionDto,
          FinanceAdjustmentsAidDecisionDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'outcome')
  FinanceAdjustmentsAidDecisionDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  award,  decline,  };

  /// 0 for decline
  @BuiltValueField(wireName: r'award')
  String get award;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Notice reference sent to the applicant
  @BuiltValueField(wireName: r'notice_ref')
  String get noticeRef;

  FinanceAdjustmentsAidDecisionDto._();

  factory FinanceAdjustmentsAidDecisionDto([
    void updates(FinanceAdjustmentsAidDecisionDtoBuilder b),
  ]) = _$FinanceAdjustmentsAidDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsAidDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsAidDecisionDto> get serializer =>
      _$FinanceAdjustmentsAidDecisionDtoSerializer();
}

class _$FinanceAdjustmentsAidDecisionDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsAidDecisionDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsAidDecisionDto,
    _$FinanceAdjustmentsAidDecisionDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsAidDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsAidDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        FinanceAdjustmentsAidDecisionDtoOutcomeEnum,
      ),
    );
    yield r'award';
    yield serializers.serialize(
      object.award,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'notice_ref';
    yield serializers.serialize(
      object.noticeRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsAidDecisionDto object, {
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
    required FinanceAdjustmentsAidDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'application_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.applicationId = valueDes;
          break;
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              FinanceAdjustmentsAidDecisionDtoOutcomeEnum,
            ),
          ) as FinanceAdjustmentsAidDecisionDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'award':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.award = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'notice_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.noticeRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsAidDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsAidDecisionDtoBuilder();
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

class FinanceAdjustmentsAidDecisionDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'award')
  static const FinanceAdjustmentsAidDecisionDtoOutcomeEnum award =
      _$financeAdjustmentsAidDecisionDtoOutcomeEnum_award;
  @BuiltValueEnumConst(wireName: r'decline')
  static const FinanceAdjustmentsAidDecisionDtoOutcomeEnum decline =
      _$financeAdjustmentsAidDecisionDtoOutcomeEnum_decline;

  static Serializer<FinanceAdjustmentsAidDecisionDtoOutcomeEnum>
  get serializer => _$financeAdjustmentsAidDecisionDtoOutcomeEnumSerializer;

  const FinanceAdjustmentsAidDecisionDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsAidDecisionDtoOutcomeEnum> get values =>
      _$financeAdjustmentsAidDecisionDtoOutcomeEnumValues;
  static FinanceAdjustmentsAidDecisionDtoOutcomeEnum valueOf(String name) =>
      _$financeAdjustmentsAidDecisionDtoOutcomeEnumValueOf(name);
}
