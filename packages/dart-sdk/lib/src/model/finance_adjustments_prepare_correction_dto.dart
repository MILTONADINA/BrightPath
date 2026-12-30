//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_prepare_correction_dto.g.dart';

/// FinanceAdjustmentsPrepareCorrectionDto
///
/// Properties:
/// * [intentId]
/// * [sourceId] - Source settlement fact
/// * [priorCorrectionId] - Correction this one supersedes
/// * [kind]
/// * [amount]
/// * [currency]
/// * [baseVersion] - Source version the preparer saw (stale-base guard)
/// * [reason]
/// * [evidenceRef] - Opaque evidence reference
/// * [destinationRef] - Required for refunds: verified destination reference
/// * [payerText] - Payer as written; omitted, the source settlement's payer
@BuiltValue()
abstract class FinanceAdjustmentsPrepareCorrectionDto
    implements
        Built<FinanceAdjustmentsPrepareCorrectionDto,
            FinanceAdjustmentsPrepareCorrectionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Source settlement fact
  @BuiltValueField(wireName: r'source_id')
  String get sourceId;

  /// Correction this one supersedes
  @BuiltValueField(wireName: r'prior_correction_id')
  String? get priorCorrectionId;

  @BuiltValueField(wireName: r'kind')
  FinanceAdjustmentsPrepareCorrectionDtoKindEnum get kind;
  // enum kindEnum {  reversal,  refund,  credit,  waiver,  write_off,  };

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum get currency;
  // enum currencyEnum {  AOA,  BIF,  BWP,  CDF,  CVE,  DJF,  DZD,  EGP,  ERN,  ETB,  EUR,  GBP,  GHS,  GMD,  GNF,  KES,  KMF,  LRD,  LSL,  LYD,  MAD,  MGA,  MRU,  MUR,  MWK,  MZN,  NAD,  NGN,  RWF,  SCR,  SDG,  SLE,  SOS,  SSP,  STN,  SZL,  TND,  TZS,  UGX,  USD,  XAF,  XOF,  ZAR,  ZMW,  ZWG,  };

  /// Source version the preparer saw (stale-base guard)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Opaque evidence reference
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  /// Required for refunds: verified destination reference
  @BuiltValueField(wireName: r'destination_ref')
  String? get destinationRef;

  /// Payer as written; omitted, the source settlement's payer
  @BuiltValueField(wireName: r'payer_text')
  String? get payerText;

  FinanceAdjustmentsPrepareCorrectionDto._();

  factory FinanceAdjustmentsPrepareCorrectionDto(
          [void updates(FinanceAdjustmentsPrepareCorrectionDtoBuilder b)]) =
      _$FinanceAdjustmentsPrepareCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsPrepareCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsPrepareCorrectionDto> get serializer =>
      _$FinanceAdjustmentsPrepareCorrectionDtoSerializer();
}

class _$FinanceAdjustmentsPrepareCorrectionDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsPrepareCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsPrepareCorrectionDto,
    _$FinanceAdjustmentsPrepareCorrectionDto
  ];

  @override
  final String wireName = r'FinanceAdjustmentsPrepareCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsPrepareCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'source_id';
    yield serializers.serialize(
      object.sourceId,
      specifiedType: const FullType(String),
    );
    if (object.priorCorrectionId != null) {
      yield r'prior_correction_id';
      yield serializers.serialize(
        object.priorCorrectionId,
        specifiedType: const FullType(String),
      );
    }
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType:
          const FullType(FinanceAdjustmentsPrepareCorrectionDtoKindEnum),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType:
          const FullType(FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    if (object.destinationRef != null) {
      yield r'destination_ref';
      yield serializers.serialize(
        object.destinationRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.payerText != null) {
      yield r'payer_text';
      yield serializers.serialize(
        object.payerText,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsPrepareCorrectionDto object, {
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
    required FinanceAdjustmentsPrepareCorrectionDtoBuilder result,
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
        case r'source_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceId = valueDes;
          break;
        case r'prior_correction_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.priorCorrectionId = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(FinanceAdjustmentsPrepareCorrectionDtoKindEnum),
          ) as FinanceAdjustmentsPrepareCorrectionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'amount':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum),
          ) as FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum;
          result.currency = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'destination_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.destinationRef = valueDes;
          break;
        case r'payer_text':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.payerText = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsPrepareCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsPrepareCorrectionDtoBuilder();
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

class FinanceAdjustmentsPrepareCorrectionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reversal')
  static const FinanceAdjustmentsPrepareCorrectionDtoKindEnum reversal =
      _$financeAdjustmentsPrepareCorrectionDtoKindEnum_reversal;
  @BuiltValueEnumConst(wireName: r'refund')
  static const FinanceAdjustmentsPrepareCorrectionDtoKindEnum refund =
      _$financeAdjustmentsPrepareCorrectionDtoKindEnum_refund;
  @BuiltValueEnumConst(wireName: r'credit')
  static const FinanceAdjustmentsPrepareCorrectionDtoKindEnum credit =
      _$financeAdjustmentsPrepareCorrectionDtoKindEnum_credit;
  @BuiltValueEnumConst(wireName: r'waiver')
  static const FinanceAdjustmentsPrepareCorrectionDtoKindEnum waiver =
      _$financeAdjustmentsPrepareCorrectionDtoKindEnum_waiver;
  @BuiltValueEnumConst(wireName: r'write_off')
  static const FinanceAdjustmentsPrepareCorrectionDtoKindEnum writeOff =
      _$financeAdjustmentsPrepareCorrectionDtoKindEnum_writeOff;

  static Serializer<FinanceAdjustmentsPrepareCorrectionDtoKindEnum>
      get serializer =>
          _$financeAdjustmentsPrepareCorrectionDtoKindEnumSerializer;

  const FinanceAdjustmentsPrepareCorrectionDtoKindEnum._(String name)
      : super(name);

  static BuiltSet<FinanceAdjustmentsPrepareCorrectionDtoKindEnum> get values =>
      _$financeAdjustmentsPrepareCorrectionDtoKindEnumValues;
  static FinanceAdjustmentsPrepareCorrectionDtoKindEnum valueOf(String name) =>
      _$financeAdjustmentsPrepareCorrectionDtoKindEnumValueOf(name);
}

class FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'AOA')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum AOA =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_AOA;
  @BuiltValueEnumConst(wireName: r'BIF')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum BIF =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_BIF;
  @BuiltValueEnumConst(wireName: r'BWP')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum BWP =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_BWP;
  @BuiltValueEnumConst(wireName: r'CDF')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum CDF =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_CDF;
  @BuiltValueEnumConst(wireName: r'CVE')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum CVE =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_CVE;
  @BuiltValueEnumConst(wireName: r'DJF')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum DJF =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_DJF;
  @BuiltValueEnumConst(wireName: r'DZD')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum DZD =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_DZD;
  @BuiltValueEnumConst(wireName: r'EGP')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum EGP =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_EGP;
  @BuiltValueEnumConst(wireName: r'ERN')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum ERN =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_ERN;
  @BuiltValueEnumConst(wireName: r'ETB')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum ETB =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_ETB;
  @BuiltValueEnumConst(wireName: r'EUR')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum EUR =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_EUR;
  @BuiltValueEnumConst(wireName: r'GBP')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum GBP =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_GBP;
  @BuiltValueEnumConst(wireName: r'GHS')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum GHS =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_GHS;
  @BuiltValueEnumConst(wireName: r'GMD')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum GMD =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_GMD;
  @BuiltValueEnumConst(wireName: r'GNF')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum GNF =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_GNF;
  @BuiltValueEnumConst(wireName: r'KES')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum KES =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_KES;
  @BuiltValueEnumConst(wireName: r'KMF')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum KMF =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_KMF;
  @BuiltValueEnumConst(wireName: r'LRD')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum LRD =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_LRD;
  @BuiltValueEnumConst(wireName: r'LSL')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum LSL =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_LSL;
  @BuiltValueEnumConst(wireName: r'LYD')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum LYD =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_LYD;
  @BuiltValueEnumConst(wireName: r'MAD')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum MAD =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_MAD;
  @BuiltValueEnumConst(wireName: r'MGA')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum MGA =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_MGA;
  @BuiltValueEnumConst(wireName: r'MRU')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum MRU =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_MRU;
  @BuiltValueEnumConst(wireName: r'MUR')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum MUR =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_MUR;
  @BuiltValueEnumConst(wireName: r'MWK')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum MWK =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_MWK;
  @BuiltValueEnumConst(wireName: r'MZN')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum MZN =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_MZN;
  @BuiltValueEnumConst(wireName: r'NAD')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum NAD =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_NAD;
  @BuiltValueEnumConst(wireName: r'NGN')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum NGN =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_NGN;
  @BuiltValueEnumConst(wireName: r'RWF')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum RWF =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_RWF;
  @BuiltValueEnumConst(wireName: r'SCR')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum SCR =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_SCR;
  @BuiltValueEnumConst(wireName: r'SDG')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum SDG =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_SDG;
  @BuiltValueEnumConst(wireName: r'SLE')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum SLE =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_SLE;
  @BuiltValueEnumConst(wireName: r'SOS')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum SOS =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_SOS;
  @BuiltValueEnumConst(wireName: r'SSP')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum SSP =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_SSP;
  @BuiltValueEnumConst(wireName: r'STN')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum STN =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_STN;
  @BuiltValueEnumConst(wireName: r'SZL')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum SZL =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_SZL;
  @BuiltValueEnumConst(wireName: r'TND')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum TND =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_TND;
  @BuiltValueEnumConst(wireName: r'TZS')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum TZS =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_TZS;
  @BuiltValueEnumConst(wireName: r'UGX')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum UGX =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_UGX;
  @BuiltValueEnumConst(wireName: r'USD')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum USD =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_USD;
  @BuiltValueEnumConst(wireName: r'XAF')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum XAF =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_XAF;
  @BuiltValueEnumConst(wireName: r'XOF')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum XOF =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_XOF;
  @BuiltValueEnumConst(wireName: r'ZAR')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum ZAR =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_ZAR;
  @BuiltValueEnumConst(wireName: r'ZMW')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum ZMW =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_ZMW;
  @BuiltValueEnumConst(wireName: r'ZWG')
  static const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum ZWG =
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnum_ZWG;

  static Serializer<FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum>
      get serializer =>
          _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnumSerializer;

  const FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum._(String name)
      : super(name);

  static BuiltSet<FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum>
      get values => _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnumValues;
  static FinanceAdjustmentsPrepareCorrectionDtoCurrencyEnum valueOf(
          String name) =>
      _$financeAdjustmentsPrepareCorrectionDtoCurrencyEnumValueOf(name);
}
