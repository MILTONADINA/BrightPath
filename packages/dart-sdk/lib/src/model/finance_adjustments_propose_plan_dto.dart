//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_adjustments_plan_installment_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_propose_plan_dto.g.dart';

/// FinanceAdjustmentsProposePlanDto
///
/// Properties:
/// * [intentId]
/// * [studentId]
/// * [payerRef] - Guardian who must accept
/// * [currency]
/// * [installments]
@BuiltValue()
abstract class FinanceAdjustmentsProposePlanDto
    implements
        Built<
          FinanceAdjustmentsProposePlanDto,
          FinanceAdjustmentsProposePlanDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Guardian who must accept
  @BuiltValueField(wireName: r'payer_ref')
  String get payerRef;

  @BuiltValueField(wireName: r'currency')
  FinanceAdjustmentsProposePlanDtoCurrencyEnum get currency;
  // enum currencyEnum {  AOA,  BIF,  BWP,  CDF,  CVE,  DJF,  DZD,  EGP,  ERN,  ETB,  EUR,  GBP,  GHS,  GMD,  GNF,  KES,  KMF,  LRD,  LSL,  LYD,  MAD,  MGA,  MRU,  MUR,  MWK,  MZN,  NAD,  NGN,  RWF,  SCR,  SDG,  SLE,  SOS,  SSP,  STN,  SZL,  TND,  TZS,  UGX,  USD,  XAF,  XOF,  ZAR,  ZMW,  ZWG,  };

  @BuiltValueField(wireName: r'installments')
  BuiltList<FinanceAdjustmentsPlanInstallmentDto> get installments;

  FinanceAdjustmentsProposePlanDto._();

  factory FinanceAdjustmentsProposePlanDto([
    void updates(FinanceAdjustmentsProposePlanDtoBuilder b),
  ]) = _$FinanceAdjustmentsProposePlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsProposePlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsProposePlanDto> get serializer =>
      _$FinanceAdjustmentsProposePlanDtoSerializer();
}

class _$FinanceAdjustmentsProposePlanDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsProposePlanDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsProposePlanDto,
    _$FinanceAdjustmentsProposePlanDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsProposePlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsProposePlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'payer_ref';
    yield serializers.serialize(
      object.payerRef,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(
        FinanceAdjustmentsProposePlanDtoCurrencyEnum,
      ),
    );
    yield r'installments';
    yield serializers.serialize(
      object.installments,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceAdjustmentsPlanInstallmentDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsProposePlanDto object, {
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
    required FinanceAdjustmentsProposePlanDtoBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'payer_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.payerRef = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsProposePlanDtoCurrencyEnum,
                    ),
                  )
                  as FinanceAdjustmentsProposePlanDtoCurrencyEnum;
          result.currency = valueDes;
          break;
        case r'installments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FinanceAdjustmentsPlanInstallmentDto),
                    ]),
                  )
                  as BuiltList<FinanceAdjustmentsPlanInstallmentDto>;
          result.installments.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsProposePlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsProposePlanDtoBuilder();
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

class FinanceAdjustmentsProposePlanDtoCurrencyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'AOA')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum AOA =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_AOA;
  @BuiltValueEnumConst(wireName: r'BIF')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum BIF =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_BIF;
  @BuiltValueEnumConst(wireName: r'BWP')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum BWP =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_BWP;
  @BuiltValueEnumConst(wireName: r'CDF')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum CDF =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_CDF;
  @BuiltValueEnumConst(wireName: r'CVE')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum CVE =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_CVE;
  @BuiltValueEnumConst(wireName: r'DJF')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum DJF =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_DJF;
  @BuiltValueEnumConst(wireName: r'DZD')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum DZD =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_DZD;
  @BuiltValueEnumConst(wireName: r'EGP')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum EGP =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_EGP;
  @BuiltValueEnumConst(wireName: r'ERN')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum ERN =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_ERN;
  @BuiltValueEnumConst(wireName: r'ETB')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum ETB =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_ETB;
  @BuiltValueEnumConst(wireName: r'EUR')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum EUR =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_EUR;
  @BuiltValueEnumConst(wireName: r'GBP')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum GBP =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_GBP;
  @BuiltValueEnumConst(wireName: r'GHS')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum GHS =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_GHS;
  @BuiltValueEnumConst(wireName: r'GMD')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum GMD =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_GMD;
  @BuiltValueEnumConst(wireName: r'GNF')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum GNF =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_GNF;
  @BuiltValueEnumConst(wireName: r'KES')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum KES =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_KES;
  @BuiltValueEnumConst(wireName: r'KMF')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum KMF =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_KMF;
  @BuiltValueEnumConst(wireName: r'LRD')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum LRD =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_LRD;
  @BuiltValueEnumConst(wireName: r'LSL')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum LSL =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_LSL;
  @BuiltValueEnumConst(wireName: r'LYD')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum LYD =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_LYD;
  @BuiltValueEnumConst(wireName: r'MAD')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum MAD =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_MAD;
  @BuiltValueEnumConst(wireName: r'MGA')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum MGA =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_MGA;
  @BuiltValueEnumConst(wireName: r'MRU')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum MRU =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_MRU;
  @BuiltValueEnumConst(wireName: r'MUR')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum MUR =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_MUR;
  @BuiltValueEnumConst(wireName: r'MWK')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum MWK =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_MWK;
  @BuiltValueEnumConst(wireName: r'MZN')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum MZN =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_MZN;
  @BuiltValueEnumConst(wireName: r'NAD')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum NAD =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_NAD;
  @BuiltValueEnumConst(wireName: r'NGN')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum NGN =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_NGN;
  @BuiltValueEnumConst(wireName: r'RWF')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum RWF =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_RWF;
  @BuiltValueEnumConst(wireName: r'SCR')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum SCR =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_SCR;
  @BuiltValueEnumConst(wireName: r'SDG')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum SDG =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_SDG;
  @BuiltValueEnumConst(wireName: r'SLE')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum SLE =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_SLE;
  @BuiltValueEnumConst(wireName: r'SOS')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum SOS =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_SOS;
  @BuiltValueEnumConst(wireName: r'SSP')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum SSP =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_SSP;
  @BuiltValueEnumConst(wireName: r'STN')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum STN =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_STN;
  @BuiltValueEnumConst(wireName: r'SZL')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum SZL =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_SZL;
  @BuiltValueEnumConst(wireName: r'TND')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum TND =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_TND;
  @BuiltValueEnumConst(wireName: r'TZS')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum TZS =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_TZS;
  @BuiltValueEnumConst(wireName: r'UGX')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum UGX =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_UGX;
  @BuiltValueEnumConst(wireName: r'USD')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum USD =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_USD;
  @BuiltValueEnumConst(wireName: r'XAF')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum XAF =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_XAF;
  @BuiltValueEnumConst(wireName: r'XOF')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum XOF =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_XOF;
  @BuiltValueEnumConst(wireName: r'ZAR')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum ZAR =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_ZAR;
  @BuiltValueEnumConst(wireName: r'ZMW')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum ZMW =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_ZMW;
  @BuiltValueEnumConst(wireName: r'ZWG')
  static const FinanceAdjustmentsProposePlanDtoCurrencyEnum ZWG =
      _$financeAdjustmentsProposePlanDtoCurrencyEnum_ZWG;

  static Serializer<FinanceAdjustmentsProposePlanDtoCurrencyEnum>
  get serializer => _$financeAdjustmentsProposePlanDtoCurrencyEnumSerializer;

  const FinanceAdjustmentsProposePlanDtoCurrencyEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsProposePlanDtoCurrencyEnum> get values =>
      _$financeAdjustmentsProposePlanDtoCurrencyEnumValues;
  static FinanceAdjustmentsProposePlanDtoCurrencyEnum valueOf(String name) =>
      _$financeAdjustmentsProposePlanDtoCurrencyEnumValueOf(name);
}
