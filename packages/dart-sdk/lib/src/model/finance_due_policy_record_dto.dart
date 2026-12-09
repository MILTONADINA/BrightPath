//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_due_policy_record_dto.g.dart';

/// FinanceDuePolicyRecordDto
///
/// Properties:
/// * [intentId] - Client intent id (ZERO_OR_ONE)
/// * [organizationId] - ADR-006 leaf school
/// * [expectedVersion] - Current version when superseding; omit for the first
/// * [graceDays]
/// * [noticeDays]
/// * [fairnessRuleRef]
/// * [partialValueRuleRef]
/// * [disputeRuleRef]
/// * [appealRuleRef]
/// * [allowedConsequences]
/// * [approvalReference] - Reference of the school-signed policy this version encodes
@BuiltValue()
abstract class FinanceDuePolicyRecordDto
    implements
        Built<FinanceDuePolicyRecordDto, FinanceDuePolicyRecordDtoBuilder> {
  /// Client intent id (ZERO_OR_ONE)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// ADR-006 leaf school
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Current version when superseding; omit for the first
  @BuiltValueField(wireName: r'expected_version')
  num? get expectedVersion;

  @BuiltValueField(wireName: r'grace_days')
  num? get graceDays;

  @BuiltValueField(wireName: r'notice_days')
  num? get noticeDays;

  @BuiltValueField(wireName: r'fairness_rule_ref')
  String? get fairnessRuleRef;

  @BuiltValueField(wireName: r'partial_value_rule_ref')
  String? get partialValueRuleRef;

  @BuiltValueField(wireName: r'dispute_rule_ref')
  String? get disputeRuleRef;

  @BuiltValueField(wireName: r'appeal_rule_ref')
  String? get appealRuleRef;

  @BuiltValueField(wireName: r'allowed_consequences')
  BuiltList<FinanceDuePolicyRecordDtoAllowedConsequencesEnum>
  get allowedConsequences;
  // enum allowedConsequencesEnum {  overdue_label,  reminder,  };

  /// Reference of the school-signed policy this version encodes
  @BuiltValueField(wireName: r'approval_reference')
  String get approvalReference;

  FinanceDuePolicyRecordDto._();

  factory FinanceDuePolicyRecordDto([
    void updates(FinanceDuePolicyRecordDtoBuilder b),
  ]) = _$FinanceDuePolicyRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceDuePolicyRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceDuePolicyRecordDto> get serializer =>
      _$FinanceDuePolicyRecordDtoSerializer();
}

class _$FinanceDuePolicyRecordDtoSerializer
    implements PrimitiveSerializer<FinanceDuePolicyRecordDto> {
  @override
  final Iterable<Type> types = const [
    FinanceDuePolicyRecordDto,
    _$FinanceDuePolicyRecordDto,
  ];

  @override
  final String wireName = r'FinanceDuePolicyRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceDuePolicyRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    if (object.expectedVersion != null) {
      yield r'expected_version';
      yield serializers.serialize(
        object.expectedVersion,
        specifiedType: const FullType(num),
      );
    }
    if (object.graceDays != null) {
      yield r'grace_days';
      yield serializers.serialize(
        object.graceDays,
        specifiedType: const FullType.nullable(num),
      );
    }
    if (object.noticeDays != null) {
      yield r'notice_days';
      yield serializers.serialize(
        object.noticeDays,
        specifiedType: const FullType.nullable(num),
      );
    }
    if (object.fairnessRuleRef != null) {
      yield r'fairness_rule_ref';
      yield serializers.serialize(
        object.fairnessRuleRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.partialValueRuleRef != null) {
      yield r'partial_value_rule_ref';
      yield serializers.serialize(
        object.partialValueRuleRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.disputeRuleRef != null) {
      yield r'dispute_rule_ref';
      yield serializers.serialize(
        object.disputeRuleRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.appealRuleRef != null) {
      yield r'appeal_rule_ref';
      yield serializers.serialize(
        object.appealRuleRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'allowed_consequences';
    yield serializers.serialize(
      object.allowedConsequences,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceDuePolicyRecordDtoAllowedConsequencesEnum),
      ]),
    );
    yield r'approval_reference';
    yield serializers.serialize(
      object.approvalReference,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceDuePolicyRecordDto object, {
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
    required FinanceDuePolicyRecordDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'grace_days':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.graceDays = valueDes;
          break;
        case r'notice_days':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.noticeDays = valueDes;
          break;
        case r'fairness_rule_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fairnessRuleRef = valueDes;
          break;
        case r'partial_value_rule_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.partialValueRuleRef = valueDes;
          break;
        case r'dispute_rule_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.disputeRuleRef = valueDes;
          break;
        case r'appeal_rule_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.appealRuleRef = valueDes;
          break;
        case r'allowed_consequences':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        FinanceDuePolicyRecordDtoAllowedConsequencesEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    FinanceDuePolicyRecordDtoAllowedConsequencesEnum
                  >;
          result.allowedConsequences.replace(valueDes);
          break;
        case r'approval_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvalReference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceDuePolicyRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceDuePolicyRecordDtoBuilder();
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

class FinanceDuePolicyRecordDtoAllowedConsequencesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'overdue_label')
  static const FinanceDuePolicyRecordDtoAllowedConsequencesEnum overdueLabel =
      _$financeDuePolicyRecordDtoAllowedConsequencesEnum_overdueLabel;
  @BuiltValueEnumConst(wireName: r'reminder')
  static const FinanceDuePolicyRecordDtoAllowedConsequencesEnum reminder =
      _$financeDuePolicyRecordDtoAllowedConsequencesEnum_reminder;

  static Serializer<FinanceDuePolicyRecordDtoAllowedConsequencesEnum>
  get serializer =>
      _$financeDuePolicyRecordDtoAllowedConsequencesEnumSerializer;

  const FinanceDuePolicyRecordDtoAllowedConsequencesEnum._(String name)
    : super(name);

  static BuiltSet<FinanceDuePolicyRecordDtoAllowedConsequencesEnum>
  get values => _$financeDuePolicyRecordDtoAllowedConsequencesEnumValues;
  static FinanceDuePolicyRecordDtoAllowedConsequencesEnum valueOf(
    String name,
  ) => _$financeDuePolicyRecordDtoAllowedConsequencesEnumValueOf(name);
}
