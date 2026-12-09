//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_due_policy_response_dto.g.dart';

/// FinanceDuePolicyResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [policyKey]
/// * [version]
/// * [status]
/// * [graceDays]
/// * [noticeDays]
/// * [fairnessRuleRef]
/// * [partialValueRuleRef]
/// * [disputeRuleRef]
/// * [appealRuleRef]
/// * [allowedConsequences]
/// * [approvalReference]
/// * [missingDecisions] - Decisions still missing; any entry means no consequence
@BuiltValue()
abstract class FinanceDuePolicyResponseDto
    implements
        Built<FinanceDuePolicyResponseDto, FinanceDuePolicyResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'policy_key')
  String get policyKey;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'status')
  FinanceDuePolicyResponseDtoStatusEnum get status;
  // enum statusEnum {  current,  superseded,  };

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
  BuiltList<FinanceDuePolicyResponseDtoAllowedConsequencesEnum>
  get allowedConsequences;
  // enum allowedConsequencesEnum {  overdue_label,  reminder,  };

  @BuiltValueField(wireName: r'approval_reference')
  String get approvalReference;

  /// Decisions still missing; any entry means no consequence
  @BuiltValueField(wireName: r'missing_decisions')
  BuiltList<String> get missingDecisions;

  FinanceDuePolicyResponseDto._();

  factory FinanceDuePolicyResponseDto([
    void updates(FinanceDuePolicyResponseDtoBuilder b),
  ]) = _$FinanceDuePolicyResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceDuePolicyResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceDuePolicyResponseDto> get serializer =>
      _$FinanceDuePolicyResponseDtoSerializer();
}

class _$FinanceDuePolicyResponseDtoSerializer
    implements PrimitiveSerializer<FinanceDuePolicyResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceDuePolicyResponseDto,
    _$FinanceDuePolicyResponseDto,
  ];

  @override
  final String wireName = r'FinanceDuePolicyResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceDuePolicyResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'policy_key';
    yield serializers.serialize(
      object.policyKey,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(FinanceDuePolicyResponseDtoStatusEnum),
    );
    yield r'grace_days';
    yield object.graceDays == null
        ? null
        : serializers.serialize(
            object.graceDays,
            specifiedType: const FullType.nullable(num),
          );
    yield r'notice_days';
    yield object.noticeDays == null
        ? null
        : serializers.serialize(
            object.noticeDays,
            specifiedType: const FullType.nullable(num),
          );
    yield r'fairness_rule_ref';
    yield object.fairnessRuleRef == null
        ? null
        : serializers.serialize(
            object.fairnessRuleRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'partial_value_rule_ref';
    yield object.partialValueRuleRef == null
        ? null
        : serializers.serialize(
            object.partialValueRuleRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'dispute_rule_ref';
    yield object.disputeRuleRef == null
        ? null
        : serializers.serialize(
            object.disputeRuleRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'appeal_rule_ref';
    yield object.appealRuleRef == null
        ? null
        : serializers.serialize(
            object.appealRuleRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'allowed_consequences';
    yield serializers.serialize(
      object.allowedConsequences,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceDuePolicyResponseDtoAllowedConsequencesEnum),
      ]),
    );
    yield r'approval_reference';
    yield serializers.serialize(
      object.approvalReference,
      specifiedType: const FullType(String),
    );
    yield r'missing_decisions';
    yield serializers.serialize(
      object.missingDecisions,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceDuePolicyResponseDto object, {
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
    required FinanceDuePolicyResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
        case r'policy_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyKey = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceDuePolicyResponseDtoStatusEnum,
                    ),
                  )
                  as FinanceDuePolicyResponseDtoStatusEnum;
          result.status = valueDes;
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
                        FinanceDuePolicyResponseDtoAllowedConsequencesEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    FinanceDuePolicyResponseDtoAllowedConsequencesEnum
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
        case r'missing_decisions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.missingDecisions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceDuePolicyResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceDuePolicyResponseDtoBuilder();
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

class FinanceDuePolicyResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'current')
  static const FinanceDuePolicyResponseDtoStatusEnum current =
      _$financeDuePolicyResponseDtoStatusEnum_current;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const FinanceDuePolicyResponseDtoStatusEnum superseded =
      _$financeDuePolicyResponseDtoStatusEnum_superseded;

  static Serializer<FinanceDuePolicyResponseDtoStatusEnum> get serializer =>
      _$financeDuePolicyResponseDtoStatusEnumSerializer;

  const FinanceDuePolicyResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<FinanceDuePolicyResponseDtoStatusEnum> get values =>
      _$financeDuePolicyResponseDtoStatusEnumValues;
  static FinanceDuePolicyResponseDtoStatusEnum valueOf(String name) =>
      _$financeDuePolicyResponseDtoStatusEnumValueOf(name);
}

class FinanceDuePolicyResponseDtoAllowedConsequencesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'overdue_label')
  static const FinanceDuePolicyResponseDtoAllowedConsequencesEnum overdueLabel =
      _$financeDuePolicyResponseDtoAllowedConsequencesEnum_overdueLabel;
  @BuiltValueEnumConst(wireName: r'reminder')
  static const FinanceDuePolicyResponseDtoAllowedConsequencesEnum reminder =
      _$financeDuePolicyResponseDtoAllowedConsequencesEnum_reminder;

  static Serializer<FinanceDuePolicyResponseDtoAllowedConsequencesEnum>
  get serializer =>
      _$financeDuePolicyResponseDtoAllowedConsequencesEnumSerializer;

  const FinanceDuePolicyResponseDtoAllowedConsequencesEnum._(String name)
    : super(name);

  static BuiltSet<FinanceDuePolicyResponseDtoAllowedConsequencesEnum>
  get values => _$financeDuePolicyResponseDtoAllowedConsequencesEnumValues;
  static FinanceDuePolicyResponseDtoAllowedConsequencesEnum valueOf(
    String name,
  ) => _$financeDuePolicyResponseDtoAllowedConsequencesEnumValueOf(name);
}
