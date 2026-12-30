//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_obligation_item_response_dto.g.dart';

/// FinanceObligationItemResponseDto
///
/// Properties:
/// * [id]
/// * [sequence]
/// * [itemIntentId]
/// * [studentId]
/// * [outcome]
/// * [refusalReason]
/// * [alreadyBilledLines] - Names of year-wide fees not billed here because this learner was already billed for them
/// * [invoiceId]
/// * [amount]
/// * [currency]
@BuiltValue()
abstract class FinanceObligationItemResponseDto
    implements
        Built<FinanceObligationItemResponseDto,
            FinanceObligationItemResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'sequence')
  num get sequence;

  @BuiltValueField(wireName: r'item_intent_id')
  String get itemIntentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'outcome')
  FinanceObligationItemResponseDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  pending,  issued,  refused,  };

  @BuiltValueField(wireName: r'refusal_reason')
  FinanceObligationItemResponseDtoRefusalReasonEnum? get refusalReason;
  // enum refusalReasonEnum {  missing_currency,  duplicate_payer_linkage,  no_payer_linkage,  stale_enrollment,  student_out_of_scope,  existing_obligation,  no_applicable_fee,  unrecorded_fee_replacement,  withdrawn_membership_old_row_enrolled,  };

  /// Names of year-wide fees not billed here because this learner was already billed for them
  @BuiltValueField(wireName: r'already_billed_lines')
  BuiltList<String> get alreadyBilledLines;

  @BuiltValueField(wireName: r'invoice_id')
  String? get invoiceId;

  @BuiltValueField(wireName: r'amount')
  String? get amount;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  FinanceObligationItemResponseDto._();

  factory FinanceObligationItemResponseDto(
          [void updates(FinanceObligationItemResponseDtoBuilder b)]) =
      _$FinanceObligationItemResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceObligationItemResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceObligationItemResponseDto> get serializer =>
      _$FinanceObligationItemResponseDtoSerializer();
}

class _$FinanceObligationItemResponseDtoSerializer
    implements PrimitiveSerializer<FinanceObligationItemResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceObligationItemResponseDto,
    _$FinanceObligationItemResponseDto
  ];

  @override
  final String wireName = r'FinanceObligationItemResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceObligationItemResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'sequence';
    yield serializers.serialize(
      object.sequence,
      specifiedType: const FullType(num),
    );
    yield r'item_intent_id';
    yield serializers.serialize(
      object.itemIntentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType:
          const FullType(FinanceObligationItemResponseDtoOutcomeEnum),
    );
    yield r'refusal_reason';
    yield object.refusalReason == null
        ? null
        : serializers.serialize(
            object.refusalReason,
            specifiedType: const FullType.nullable(
                FinanceObligationItemResponseDtoRefusalReasonEnum),
          );
    yield r'already_billed_lines';
    yield serializers.serialize(
      object.alreadyBilledLines,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'invoice_id';
    yield object.invoiceId == null
        ? null
        : serializers.serialize(
            object.invoiceId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'amount';
    yield object.amount == null
        ? null
        : serializers.serialize(
            object.amount,
            specifiedType: const FullType.nullable(String),
          );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceObligationItemResponseDto object, {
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
    required FinanceObligationItemResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'sequence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sequence = valueDes;
          break;
        case r'item_intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.itemIntentId = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(FinanceObligationItemResponseDtoOutcomeEnum),
          ) as FinanceObligationItemResponseDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'refusal_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
                FinanceObligationItemResponseDtoRefusalReasonEnum),
          ) as FinanceObligationItemResponseDtoRefusalReasonEnum?;
          if (valueDes == null) continue;
          result.refusalReason = valueDes;
          break;
        case r'already_billed_lines':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.alreadyBilledLines.replace(valueDes);
          break;
        case r'invoice_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.invoiceId = valueDes;
          break;
        case r'amount':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceObligationItemResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceObligationItemResponseDtoBuilder();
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

class FinanceObligationItemResponseDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const FinanceObligationItemResponseDtoOutcomeEnum pending =
      _$financeObligationItemResponseDtoOutcomeEnum_pending;
  @BuiltValueEnumConst(wireName: r'issued')
  static const FinanceObligationItemResponseDtoOutcomeEnum issued =
      _$financeObligationItemResponseDtoOutcomeEnum_issued;
  @BuiltValueEnumConst(wireName: r'refused')
  static const FinanceObligationItemResponseDtoOutcomeEnum refused =
      _$financeObligationItemResponseDtoOutcomeEnum_refused;

  static Serializer<FinanceObligationItemResponseDtoOutcomeEnum>
      get serializer => _$financeObligationItemResponseDtoOutcomeEnumSerializer;

  const FinanceObligationItemResponseDtoOutcomeEnum._(String name)
      : super(name);

  static BuiltSet<FinanceObligationItemResponseDtoOutcomeEnum> get values =>
      _$financeObligationItemResponseDtoOutcomeEnumValues;
  static FinanceObligationItemResponseDtoOutcomeEnum valueOf(String name) =>
      _$financeObligationItemResponseDtoOutcomeEnumValueOf(name);
}

class FinanceObligationItemResponseDtoRefusalReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'missing_currency')
  static const FinanceObligationItemResponseDtoRefusalReasonEnum
      missingCurrency =
      _$financeObligationItemResponseDtoRefusalReasonEnum_missingCurrency;
  @BuiltValueEnumConst(wireName: r'duplicate_payer_linkage')
  static const FinanceObligationItemResponseDtoRefusalReasonEnum
      duplicatePayerLinkage =
      _$financeObligationItemResponseDtoRefusalReasonEnum_duplicatePayerLinkage;
  @BuiltValueEnumConst(wireName: r'no_payer_linkage')
  static const FinanceObligationItemResponseDtoRefusalReasonEnum
      noPayerLinkage =
      _$financeObligationItemResponseDtoRefusalReasonEnum_noPayerLinkage;
  @BuiltValueEnumConst(wireName: r'stale_enrollment')
  static const FinanceObligationItemResponseDtoRefusalReasonEnum
      staleEnrollment =
      _$financeObligationItemResponseDtoRefusalReasonEnum_staleEnrollment;
  @BuiltValueEnumConst(wireName: r'student_out_of_scope')
  static const FinanceObligationItemResponseDtoRefusalReasonEnum
      studentOutOfScope =
      _$financeObligationItemResponseDtoRefusalReasonEnum_studentOutOfScope;
  @BuiltValueEnumConst(wireName: r'existing_obligation')
  static const FinanceObligationItemResponseDtoRefusalReasonEnum
      existingObligation =
      _$financeObligationItemResponseDtoRefusalReasonEnum_existingObligation;
  @BuiltValueEnumConst(wireName: r'no_applicable_fee')
  static const FinanceObligationItemResponseDtoRefusalReasonEnum
      noApplicableFee =
      _$financeObligationItemResponseDtoRefusalReasonEnum_noApplicableFee;
  @BuiltValueEnumConst(wireName: r'unrecorded_fee_replacement')
  static const FinanceObligationItemResponseDtoRefusalReasonEnum
      unrecordedFeeReplacement =
      _$financeObligationItemResponseDtoRefusalReasonEnum_unrecordedFeeReplacement;
  @BuiltValueEnumConst(wireName: r'withdrawn_membership_old_row_enrolled')
  static const FinanceObligationItemResponseDtoRefusalReasonEnum
      withdrawnMembershipOldRowEnrolled =
      _$financeObligationItemResponseDtoRefusalReasonEnum_withdrawnMembershipOldRowEnrolled;

  static Serializer<FinanceObligationItemResponseDtoRefusalReasonEnum>
      get serializer =>
          _$financeObligationItemResponseDtoRefusalReasonEnumSerializer;

  const FinanceObligationItemResponseDtoRefusalReasonEnum._(String name)
      : super(name);

  static BuiltSet<FinanceObligationItemResponseDtoRefusalReasonEnum>
      get values => _$financeObligationItemResponseDtoRefusalReasonEnumValues;
  static FinanceObligationItemResponseDtoRefusalReasonEnum valueOf(
          String name) =>
      _$financeObligationItemResponseDtoRefusalReasonEnumValueOf(name);
}
