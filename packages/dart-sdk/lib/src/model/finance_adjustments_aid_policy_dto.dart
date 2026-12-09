//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_aid_policy_dto.g.dart';

/// FinanceAdjustmentsAidPolicyDto
///
/// Properties:
/// * [intentId]
/// * [name]
/// * [supersedesId] - Current policy this version supersedes
/// * [eligibilityRef] - Approved eligibility rules reference
/// * [prohibitedProxies] - Inputs that may never decide aid (e.g. model scores, disability)
/// * [appealPolicyRef] - Notice and appeal policy reference
/// * [appealWindowDays]
/// * [currency]
/// * [budget]
/// * [applicationsOpenFrom]
/// * [applicationsCloseAt]
@BuiltValue()
abstract class FinanceAdjustmentsAidPolicyDto
    implements
        Built<
          FinanceAdjustmentsAidPolicyDto,
          FinanceAdjustmentsAidPolicyDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'name')
  String get name;

  /// Current policy this version supersedes
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  /// Approved eligibility rules reference
  @BuiltValueField(wireName: r'eligibility_ref')
  String get eligibilityRef;

  /// Inputs that may never decide aid (e.g. model scores, disability)
  @BuiltValueField(wireName: r'prohibited_proxies')
  BuiltList<String> get prohibitedProxies;

  /// Notice and appeal policy reference
  @BuiltValueField(wireName: r'appeal_policy_ref')
  String get appealPolicyRef;

  @BuiltValueField(wireName: r'appeal_window_days')
  num get appealWindowDays;

  @BuiltValueField(wireName: r'currency')
  FinanceAdjustmentsAidPolicyDtoCurrencyEnum get currency;
  // enum currencyEnum {  AOA,  BIF,  BWP,  CDF,  CVE,  DJF,  DZD,  EGP,  ERN,  ETB,  EUR,  GBP,  GHS,  GMD,  GNF,  KES,  KMF,  LRD,  LSL,  LYD,  MAD,  MGA,  MRU,  MUR,  MWK,  MZN,  NAD,  NGN,  RWF,  SCR,  SDG,  SLE,  SOS,  SSP,  STN,  SZL,  TND,  TZS,  UGX,  USD,  XAF,  XOF,  ZAR,  ZMW,  ZWG,  };

  @BuiltValueField(wireName: r'budget')
  String get budget;

  @BuiltValueField(wireName: r'applications_open_from')
  DateTime get applicationsOpenFrom;

  @BuiltValueField(wireName: r'applications_close_at')
  DateTime get applicationsCloseAt;

  FinanceAdjustmentsAidPolicyDto._();

  factory FinanceAdjustmentsAidPolicyDto([
    void updates(FinanceAdjustmentsAidPolicyDtoBuilder b),
  ]) = _$FinanceAdjustmentsAidPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsAidPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsAidPolicyDto> get serializer =>
      _$FinanceAdjustmentsAidPolicyDtoSerializer();
}

class _$FinanceAdjustmentsAidPolicyDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsAidPolicyDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsAidPolicyDto,
    _$FinanceAdjustmentsAidPolicyDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsAidPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsAidPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
    yield r'eligibility_ref';
    yield serializers.serialize(
      object.eligibilityRef,
      specifiedType: const FullType(String),
    );
    yield r'prohibited_proxies';
    yield serializers.serialize(
      object.prohibitedProxies,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'appeal_policy_ref';
    yield serializers.serialize(
      object.appealPolicyRef,
      specifiedType: const FullType(String),
    );
    yield r'appeal_window_days';
    yield serializers.serialize(
      object.appealWindowDays,
      specifiedType: const FullType(num),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(FinanceAdjustmentsAidPolicyDtoCurrencyEnum),
    );
    yield r'budget';
    yield serializers.serialize(
      object.budget,
      specifiedType: const FullType(String),
    );
    yield r'applications_open_from';
    yield serializers.serialize(
      object.applicationsOpenFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'applications_close_at';
    yield serializers.serialize(
      object.applicationsCloseAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsAidPolicyDto object, {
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
    required FinanceAdjustmentsAidPolicyDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersedesId = valueDes;
          break;
        case r'eligibility_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eligibilityRef = valueDes;
          break;
        case r'prohibited_proxies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.prohibitedProxies.replace(valueDes);
          break;
        case r'appeal_policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealPolicyRef = valueDes;
          break;
        case r'appeal_window_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.appealWindowDays = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsAidPolicyDtoCurrencyEnum,
                    ),
                  )
                  as FinanceAdjustmentsAidPolicyDtoCurrencyEnum;
          result.currency = valueDes;
          break;
        case r'budget':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.budget = valueDes;
          break;
        case r'applications_open_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.applicationsOpenFrom = valueDes;
          break;
        case r'applications_close_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.applicationsCloseAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsAidPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsAidPolicyDtoBuilder();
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

class FinanceAdjustmentsAidPolicyDtoCurrencyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'AOA')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum AOA =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_AOA;
  @BuiltValueEnumConst(wireName: r'BIF')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum BIF =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_BIF;
  @BuiltValueEnumConst(wireName: r'BWP')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum BWP =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_BWP;
  @BuiltValueEnumConst(wireName: r'CDF')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum CDF =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_CDF;
  @BuiltValueEnumConst(wireName: r'CVE')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum CVE =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_CVE;
  @BuiltValueEnumConst(wireName: r'DJF')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum DJF =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_DJF;
  @BuiltValueEnumConst(wireName: r'DZD')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum DZD =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_DZD;
  @BuiltValueEnumConst(wireName: r'EGP')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum EGP =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_EGP;
  @BuiltValueEnumConst(wireName: r'ERN')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum ERN =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_ERN;
  @BuiltValueEnumConst(wireName: r'ETB')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum ETB =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_ETB;
  @BuiltValueEnumConst(wireName: r'EUR')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum EUR =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_EUR;
  @BuiltValueEnumConst(wireName: r'GBP')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum GBP =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_GBP;
  @BuiltValueEnumConst(wireName: r'GHS')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum GHS =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_GHS;
  @BuiltValueEnumConst(wireName: r'GMD')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum GMD =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_GMD;
  @BuiltValueEnumConst(wireName: r'GNF')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum GNF =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_GNF;
  @BuiltValueEnumConst(wireName: r'KES')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum KES =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_KES;
  @BuiltValueEnumConst(wireName: r'KMF')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum KMF =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_KMF;
  @BuiltValueEnumConst(wireName: r'LRD')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum LRD =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_LRD;
  @BuiltValueEnumConst(wireName: r'LSL')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum LSL =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_LSL;
  @BuiltValueEnumConst(wireName: r'LYD')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum LYD =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_LYD;
  @BuiltValueEnumConst(wireName: r'MAD')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum MAD =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_MAD;
  @BuiltValueEnumConst(wireName: r'MGA')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum MGA =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_MGA;
  @BuiltValueEnumConst(wireName: r'MRU')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum MRU =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_MRU;
  @BuiltValueEnumConst(wireName: r'MUR')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum MUR =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_MUR;
  @BuiltValueEnumConst(wireName: r'MWK')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum MWK =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_MWK;
  @BuiltValueEnumConst(wireName: r'MZN')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum MZN =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_MZN;
  @BuiltValueEnumConst(wireName: r'NAD')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum NAD =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_NAD;
  @BuiltValueEnumConst(wireName: r'NGN')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum NGN =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_NGN;
  @BuiltValueEnumConst(wireName: r'RWF')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum RWF =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_RWF;
  @BuiltValueEnumConst(wireName: r'SCR')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum SCR =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_SCR;
  @BuiltValueEnumConst(wireName: r'SDG')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum SDG =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_SDG;
  @BuiltValueEnumConst(wireName: r'SLE')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum SLE =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_SLE;
  @BuiltValueEnumConst(wireName: r'SOS')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum SOS =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_SOS;
  @BuiltValueEnumConst(wireName: r'SSP')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum SSP =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_SSP;
  @BuiltValueEnumConst(wireName: r'STN')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum STN =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_STN;
  @BuiltValueEnumConst(wireName: r'SZL')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum SZL =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_SZL;
  @BuiltValueEnumConst(wireName: r'TND')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum TND =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_TND;
  @BuiltValueEnumConst(wireName: r'TZS')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum TZS =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_TZS;
  @BuiltValueEnumConst(wireName: r'UGX')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum UGX =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_UGX;
  @BuiltValueEnumConst(wireName: r'USD')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum USD =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_USD;
  @BuiltValueEnumConst(wireName: r'XAF')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum XAF =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_XAF;
  @BuiltValueEnumConst(wireName: r'XOF')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum XOF =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_XOF;
  @BuiltValueEnumConst(wireName: r'ZAR')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum ZAR =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_ZAR;
  @BuiltValueEnumConst(wireName: r'ZMW')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum ZMW =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_ZMW;
  @BuiltValueEnumConst(wireName: r'ZWG')
  static const FinanceAdjustmentsAidPolicyDtoCurrencyEnum ZWG =
      _$financeAdjustmentsAidPolicyDtoCurrencyEnum_ZWG;

  static Serializer<FinanceAdjustmentsAidPolicyDtoCurrencyEnum>
  get serializer => _$financeAdjustmentsAidPolicyDtoCurrencyEnumSerializer;

  const FinanceAdjustmentsAidPolicyDtoCurrencyEnum._(String name) : super(name);

  static BuiltSet<FinanceAdjustmentsAidPolicyDtoCurrencyEnum> get values =>
      _$financeAdjustmentsAidPolicyDtoCurrencyEnumValues;
  static FinanceAdjustmentsAidPolicyDtoCurrencyEnum valueOf(String name) =>
      _$financeAdjustmentsAidPolicyDtoCurrencyEnumValueOf(name);
}
