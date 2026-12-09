//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_aid_credit_dto.g.dart';

/// FinanceAdjustmentsAidCreditDto
///
/// Properties:
/// * [intentId]
/// * [decisionId]
/// * [obligationId] - Obligation (invoice) credited
/// * [amount]
/// * [currency]
@BuiltValue()
abstract class FinanceAdjustmentsAidCreditDto
    implements
        Built<
          FinanceAdjustmentsAidCreditDto,
          FinanceAdjustmentsAidCreditDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  /// Obligation (invoice) credited
  @BuiltValueField(wireName: r'obligation_id')
  String get obligationId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  FinanceAdjustmentsAidCreditDtoCurrencyEnum get currency;
  // enum currencyEnum {  AOA,  BIF,  BWP,  CDF,  CVE,  DJF,  DZD,  EGP,  ERN,  ETB,  EUR,  GBP,  GHS,  GMD,  GNF,  KES,  KMF,  LRD,  LSL,  LYD,  MAD,  MGA,  MRU,  MUR,  MWK,  MZN,  NAD,  NGN,  RWF,  SCR,  SDG,  SLE,  SOS,  SSP,  STN,  SZL,  TND,  TZS,  UGX,  USD,  XAF,  XOF,  ZAR,  ZMW,  ZWG,  };

  FinanceAdjustmentsAidCreditDto._();

  factory FinanceAdjustmentsAidCreditDto([
    void updates(FinanceAdjustmentsAidCreditDtoBuilder b),
  ]) = _$FinanceAdjustmentsAidCreditDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsAidCreditDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsAidCreditDto> get serializer =>
      _$FinanceAdjustmentsAidCreditDtoSerializer();
}

class _$FinanceAdjustmentsAidCreditDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsAidCreditDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsAidCreditDto,
    _$FinanceAdjustmentsAidCreditDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsAidCreditDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsAidCreditDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decision_id';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
    yield r'obligation_id';
    yield serializers.serialize(
      object.obligationId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(FinanceAdjustmentsAidCreditDtoCurrencyEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsAidCreditDto object, {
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
    required FinanceAdjustmentsAidCreditDtoBuilder result,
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
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionId = valueDes;
          break;
        case r'obligation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.obligationId = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsAidCreditDtoCurrencyEnum,
                    ),
                  )
                  as FinanceAdjustmentsAidCreditDtoCurrencyEnum;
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
  FinanceAdjustmentsAidCreditDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsAidCreditDtoBuilder();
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

class FinanceAdjustmentsAidCreditDtoCurrencyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'AOA')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum AOA =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_AOA;
  @BuiltValueEnumConst(wireName: r'BIF')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum BIF =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_BIF;
  @BuiltValueEnumConst(wireName: r'BWP')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum BWP =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_BWP;
  @BuiltValueEnumConst(wireName: r'CDF')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum CDF =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_CDF;
  @BuiltValueEnumConst(wireName: r'CVE')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum CVE =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_CVE;
  @BuiltValueEnumConst(wireName: r'DJF')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum DJF =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_DJF;
  @BuiltValueEnumConst(wireName: r'DZD')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum DZD =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_DZD;
  @BuiltValueEnumConst(wireName: r'EGP')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum EGP =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_EGP;
  @BuiltValueEnumConst(wireName: r'ERN')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum ERN =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_ERN;
  @BuiltValueEnumConst(wireName: r'ETB')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum ETB =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_ETB;
  @BuiltValueEnumConst(wireName: r'EUR')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum EUR =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_EUR;
  @BuiltValueEnumConst(wireName: r'GBP')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum GBP =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_GBP;
  @BuiltValueEnumConst(wireName: r'GHS')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum GHS =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_GHS;
  @BuiltValueEnumConst(wireName: r'GMD')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum GMD =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_GMD;
  @BuiltValueEnumConst(wireName: r'GNF')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum GNF =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_GNF;
  @BuiltValueEnumConst(wireName: r'KES')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum KES =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_KES;
  @BuiltValueEnumConst(wireName: r'KMF')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum KMF =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_KMF;
  @BuiltValueEnumConst(wireName: r'LRD')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum LRD =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_LRD;
  @BuiltValueEnumConst(wireName: r'LSL')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum LSL =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_LSL;
  @BuiltValueEnumConst(wireName: r'LYD')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum LYD =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_LYD;
  @BuiltValueEnumConst(wireName: r'MAD')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum MAD =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_MAD;
  @BuiltValueEnumConst(wireName: r'MGA')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum MGA =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_MGA;
  @BuiltValueEnumConst(wireName: r'MRU')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum MRU =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_MRU;
  @BuiltValueEnumConst(wireName: r'MUR')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum MUR =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_MUR;
  @BuiltValueEnumConst(wireName: r'MWK')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum MWK =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_MWK;
  @BuiltValueEnumConst(wireName: r'MZN')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum MZN =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_MZN;
  @BuiltValueEnumConst(wireName: r'NAD')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum NAD =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_NAD;
  @BuiltValueEnumConst(wireName: r'NGN')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum NGN =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_NGN;
  @BuiltValueEnumConst(wireName: r'RWF')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum RWF =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_RWF;
  @BuiltValueEnumConst(wireName: r'SCR')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum SCR =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_SCR;
  @BuiltValueEnumConst(wireName: r'SDG')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum SDG =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_SDG;
  @BuiltValueEnumConst(wireName: r'SLE')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum SLE =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_SLE;
  @BuiltValueEnumConst(wireName: r'SOS')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum SOS =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_SOS;
  @BuiltValueEnumConst(wireName: r'SSP')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum SSP =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_SSP;
  @BuiltValueEnumConst(wireName: r'STN')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum STN =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_STN;
  @BuiltValueEnumConst(wireName: r'SZL')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum SZL =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_SZL;
  @BuiltValueEnumConst(wireName: r'TND')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum TND =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_TND;
  @BuiltValueEnumConst(wireName: r'TZS')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum TZS =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_TZS;
  @BuiltValueEnumConst(wireName: r'UGX')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum UGX =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_UGX;
  @BuiltValueEnumConst(wireName: r'USD')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum USD =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_USD;
  @BuiltValueEnumConst(wireName: r'XAF')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum XAF =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_XAF;
  @BuiltValueEnumConst(wireName: r'XOF')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum XOF =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_XOF;
  @BuiltValueEnumConst(wireName: r'ZAR')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum ZAR =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_ZAR;
  @BuiltValueEnumConst(wireName: r'ZMW')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum ZMW =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_ZMW;
  @BuiltValueEnumConst(wireName: r'ZWG')
  static const FinanceAdjustmentsAidCreditDtoCurrencyEnum ZWG =
      _$financeAdjustmentsAidCreditDtoCurrencyEnum_ZWG;

  static Serializer<FinanceAdjustmentsAidCreditDtoCurrencyEnum>
  get serializer => _$financeAdjustmentsAidCreditDtoCurrencyEnumSerializer;

  const FinanceAdjustmentsAidCreditDtoCurrencyEnum._(String name) : super(name);

  static BuiltSet<FinanceAdjustmentsAidCreditDtoCurrencyEnum> get values =>
      _$financeAdjustmentsAidCreditDtoCurrencyEnumValues;
  static FinanceAdjustmentsAidCreditDtoCurrencyEnum valueOf(String name) =>
      _$financeAdjustmentsAidCreditDtoCurrencyEnumValueOf(name);
}
