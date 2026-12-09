//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_prepare_approval_policy_dto.g.dart';

/// FinanceAdjustmentsPrepareApprovalPolicyDto
///
/// Properties:
/// * [intentId]
/// * [currency]
/// * [singleApproverLimit] - Aggregate per payer and window one approver may approve
/// * [aggregationWindowDays]
/// * [effectiveFrom]
/// * [policySourceRef] - Reviewed policy source reference
@BuiltValue()
abstract class FinanceAdjustmentsPrepareApprovalPolicyDto
    implements
        Built<
          FinanceAdjustmentsPrepareApprovalPolicyDto,
          FinanceAdjustmentsPrepareApprovalPolicyDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'currency')
  FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum get currency;
  // enum currencyEnum {  AOA,  BIF,  BWP,  CDF,  CVE,  DJF,  DZD,  EGP,  ERN,  ETB,  EUR,  GBP,  GHS,  GMD,  GNF,  KES,  KMF,  LRD,  LSL,  LYD,  MAD,  MGA,  MRU,  MUR,  MWK,  MZN,  NAD,  NGN,  RWF,  SCR,  SDG,  SLE,  SOS,  SSP,  STN,  SZL,  TND,  TZS,  UGX,  USD,  XAF,  XOF,  ZAR,  ZMW,  ZWG,  };

  /// Aggregate per payer and window one approver may approve
  @BuiltValueField(wireName: r'single_approver_limit')
  String get singleApproverLimit;

  @BuiltValueField(wireName: r'aggregation_window_days')
  num get aggregationWindowDays;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  /// Reviewed policy source reference
  @BuiltValueField(wireName: r'policy_source_ref')
  String get policySourceRef;

  FinanceAdjustmentsPrepareApprovalPolicyDto._();

  factory FinanceAdjustmentsPrepareApprovalPolicyDto([
    void updates(FinanceAdjustmentsPrepareApprovalPolicyDtoBuilder b),
  ]) = _$FinanceAdjustmentsPrepareApprovalPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsPrepareApprovalPolicyDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsPrepareApprovalPolicyDto>
  get serializer => _$FinanceAdjustmentsPrepareApprovalPolicyDtoSerializer();
}

class _$FinanceAdjustmentsPrepareApprovalPolicyDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsPrepareApprovalPolicyDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsPrepareApprovalPolicyDto,
    _$FinanceAdjustmentsPrepareApprovalPolicyDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsPrepareApprovalPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsPrepareApprovalPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(
        FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum,
      ),
    );
    yield r'single_approver_limit';
    yield serializers.serialize(
      object.singleApproverLimit,
      specifiedType: const FullType(String),
    );
    yield r'aggregation_window_days';
    yield serializers.serialize(
      object.aggregationWindowDays,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'policy_source_ref';
    yield serializers.serialize(
      object.policySourceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsPrepareApprovalPolicyDto object, {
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
    required FinanceAdjustmentsPrepareApprovalPolicyDtoBuilder result,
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
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum,
                    ),
                  )
                  as FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum;
          result.currency = valueDes;
          break;
        case r'single_approver_limit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.singleApproverLimit = valueDes;
          break;
        case r'aggregation_window_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.aggregationWindowDays = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'policy_source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policySourceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsPrepareApprovalPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsPrepareApprovalPolicyDtoBuilder();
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

class FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'AOA')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum AOA =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_AOA;
  @BuiltValueEnumConst(wireName: r'BIF')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum BIF =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_BIF;
  @BuiltValueEnumConst(wireName: r'BWP')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum BWP =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_BWP;
  @BuiltValueEnumConst(wireName: r'CDF')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum CDF =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_CDF;
  @BuiltValueEnumConst(wireName: r'CVE')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum CVE =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_CVE;
  @BuiltValueEnumConst(wireName: r'DJF')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum DJF =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_DJF;
  @BuiltValueEnumConst(wireName: r'DZD')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum DZD =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_DZD;
  @BuiltValueEnumConst(wireName: r'EGP')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum EGP =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_EGP;
  @BuiltValueEnumConst(wireName: r'ERN')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum ERN =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_ERN;
  @BuiltValueEnumConst(wireName: r'ETB')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum ETB =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_ETB;
  @BuiltValueEnumConst(wireName: r'EUR')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum EUR =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_EUR;
  @BuiltValueEnumConst(wireName: r'GBP')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum GBP =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_GBP;
  @BuiltValueEnumConst(wireName: r'GHS')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum GHS =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_GHS;
  @BuiltValueEnumConst(wireName: r'GMD')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum GMD =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_GMD;
  @BuiltValueEnumConst(wireName: r'GNF')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum GNF =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_GNF;
  @BuiltValueEnumConst(wireName: r'KES')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum KES =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_KES;
  @BuiltValueEnumConst(wireName: r'KMF')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum KMF =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_KMF;
  @BuiltValueEnumConst(wireName: r'LRD')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum LRD =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_LRD;
  @BuiltValueEnumConst(wireName: r'LSL')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum LSL =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_LSL;
  @BuiltValueEnumConst(wireName: r'LYD')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum LYD =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_LYD;
  @BuiltValueEnumConst(wireName: r'MAD')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum MAD =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_MAD;
  @BuiltValueEnumConst(wireName: r'MGA')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum MGA =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_MGA;
  @BuiltValueEnumConst(wireName: r'MRU')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum MRU =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_MRU;
  @BuiltValueEnumConst(wireName: r'MUR')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum MUR =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_MUR;
  @BuiltValueEnumConst(wireName: r'MWK')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum MWK =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_MWK;
  @BuiltValueEnumConst(wireName: r'MZN')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum MZN =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_MZN;
  @BuiltValueEnumConst(wireName: r'NAD')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum NAD =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_NAD;
  @BuiltValueEnumConst(wireName: r'NGN')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum NGN =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_NGN;
  @BuiltValueEnumConst(wireName: r'RWF')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum RWF =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_RWF;
  @BuiltValueEnumConst(wireName: r'SCR')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum SCR =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_SCR;
  @BuiltValueEnumConst(wireName: r'SDG')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum SDG =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_SDG;
  @BuiltValueEnumConst(wireName: r'SLE')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum SLE =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_SLE;
  @BuiltValueEnumConst(wireName: r'SOS')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum SOS =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_SOS;
  @BuiltValueEnumConst(wireName: r'SSP')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum SSP =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_SSP;
  @BuiltValueEnumConst(wireName: r'STN')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum STN =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_STN;
  @BuiltValueEnumConst(wireName: r'SZL')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum SZL =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_SZL;
  @BuiltValueEnumConst(wireName: r'TND')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum TND =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_TND;
  @BuiltValueEnumConst(wireName: r'TZS')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum TZS =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_TZS;
  @BuiltValueEnumConst(wireName: r'UGX')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum UGX =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_UGX;
  @BuiltValueEnumConst(wireName: r'USD')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum USD =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_USD;
  @BuiltValueEnumConst(wireName: r'XAF')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum XAF =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_XAF;
  @BuiltValueEnumConst(wireName: r'XOF')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum XOF =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_XOF;
  @BuiltValueEnumConst(wireName: r'ZAR')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum ZAR =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_ZAR;
  @BuiltValueEnumConst(wireName: r'ZMW')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum ZMW =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_ZMW;
  @BuiltValueEnumConst(wireName: r'ZWG')
  static const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum ZWG =
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum_ZWG;

  static Serializer<FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum>
  get serializer =>
      _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnumSerializer;

  const FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum>
  get values => _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnumValues;
  static FinanceAdjustmentsPrepareApprovalPolicyDtoCurrencyEnum valueOf(
    String name,
  ) => _$financeAdjustmentsPrepareApprovalPolicyDtoCurrencyEnumValueOf(name);
}
