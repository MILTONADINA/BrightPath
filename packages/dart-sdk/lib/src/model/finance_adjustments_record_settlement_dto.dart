//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_record_settlement_dto.g.dart';

/// FinanceAdjustmentsRecordSettlementDto
///
/// Properties:
/// * [intentId] - Client intent id; one settlement per intent
/// * [kind]
/// * [referenceNamespace] - Must equal the namespace owned by `kind`
/// * [reference] - Receipt number or bank reference
/// * [studentId] - Learner the settlement is for
/// * [payerText] - Payer as written on the receipt. Send it, or payer_ref, never both
/// * [payerRef] - Legacy guardian reference related to the learner (delegated legacy payment routes)
/// * [capturedOn] - Date the money was captured
/// * [amount] - Exact decimal string
/// * [currency]
/// * [custodyEvidenceRef] - Opaque custody/evidence reference
/// * [custodyHolderId] - Staff member holding custody of the money; omitted, the signed-in actor's own staff record in the school
/// * [proposedObligationId] - Obligation (invoice) proposed for allocation; allocation itself is a separate act
@BuiltValue()
abstract class FinanceAdjustmentsRecordSettlementDto
    implements
        Built<FinanceAdjustmentsRecordSettlementDto,
            FinanceAdjustmentsRecordSettlementDtoBuilder> {
  /// Client intent id; one settlement per intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  FinanceAdjustmentsRecordSettlementDtoKindEnum get kind;
  // enum kindEnum {  cash,  bank,  };

  /// Must equal the namespace owned by `kind`
  @BuiltValueField(wireName: r'reference_namespace')
  FinanceAdjustmentsRecordSettlementDtoReferenceNamespaceEnum
      get referenceNamespace;
  // enum referenceNamespaceEnum {  cash_receipt,  bank_reference,  };

  /// Receipt number or bank reference
  @BuiltValueField(wireName: r'reference')
  String get reference;

  /// Learner the settlement is for
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Payer as written on the receipt. Send it, or payer_ref, never both
  @BuiltValueField(wireName: r'payer_text')
  String? get payerText;

  /// Legacy guardian reference related to the learner (delegated legacy payment routes)
  @BuiltValueField(wireName: r'payer_ref')
  String? get payerRef;

  /// Date the money was captured
  @BuiltValueField(wireName: r'captured_on')
  String get capturedOn;

  /// Exact decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  FinanceAdjustmentsRecordSettlementDtoCurrencyEnum get currency;
  // enum currencyEnum {  AOA,  BIF,  BWP,  CDF,  CVE,  DJF,  DZD,  EGP,  ERN,  ETB,  EUR,  GBP,  GHS,  GMD,  GNF,  KES,  KMF,  LRD,  LSL,  LYD,  MAD,  MGA,  MRU,  MUR,  MWK,  MZN,  NAD,  NGN,  RWF,  SCR,  SDG,  SLE,  SOS,  SSP,  STN,  SZL,  TND,  TZS,  UGX,  USD,  XAF,  XOF,  ZAR,  ZMW,  ZWG,  };

  /// Opaque custody/evidence reference
  @BuiltValueField(wireName: r'custody_evidence_ref')
  String get custodyEvidenceRef;

  /// Staff member holding custody of the money; omitted, the signed-in actor's own staff record in the school
  @BuiltValueField(wireName: r'custody_holder_id')
  String? get custodyHolderId;

  /// Obligation (invoice) proposed for allocation; allocation itself is a separate act
  @BuiltValueField(wireName: r'proposed_obligation_id')
  String? get proposedObligationId;

  FinanceAdjustmentsRecordSettlementDto._();

  factory FinanceAdjustmentsRecordSettlementDto(
          [void updates(FinanceAdjustmentsRecordSettlementDtoBuilder b)]) =
      _$FinanceAdjustmentsRecordSettlementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsRecordSettlementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsRecordSettlementDto> get serializer =>
      _$FinanceAdjustmentsRecordSettlementDtoSerializer();
}

class _$FinanceAdjustmentsRecordSettlementDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsRecordSettlementDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsRecordSettlementDto,
    _$FinanceAdjustmentsRecordSettlementDto
  ];

  @override
  final String wireName = r'FinanceAdjustmentsRecordSettlementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsRecordSettlementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType:
          const FullType(FinanceAdjustmentsRecordSettlementDtoKindEnum),
    );
    yield r'reference_namespace';
    yield serializers.serialize(
      object.referenceNamespace,
      specifiedType: const FullType(
          FinanceAdjustmentsRecordSettlementDtoReferenceNamespaceEnum),
    );
    yield r'reference';
    yield serializers.serialize(
      object.reference,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    if (object.payerText != null) {
      yield r'payer_text';
      yield serializers.serialize(
        object.payerText,
        specifiedType: const FullType(String),
      );
    }
    if (object.payerRef != null) {
      yield r'payer_ref';
      yield serializers.serialize(
        object.payerRef,
        specifiedType: const FullType(String),
      );
    }
    yield r'captured_on';
    yield serializers.serialize(
      object.capturedOn,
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
      specifiedType:
          const FullType(FinanceAdjustmentsRecordSettlementDtoCurrencyEnum),
    );
    yield r'custody_evidence_ref';
    yield serializers.serialize(
      object.custodyEvidenceRef,
      specifiedType: const FullType(String),
    );
    if (object.custodyHolderId != null) {
      yield r'custody_holder_id';
      yield serializers.serialize(
        object.custodyHolderId,
        specifiedType: const FullType(String),
      );
    }
    if (object.proposedObligationId != null) {
      yield r'proposed_obligation_id';
      yield serializers.serialize(
        object.proposedObligationId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsRecordSettlementDto object, {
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
    required FinanceAdjustmentsRecordSettlementDtoBuilder result,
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
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(FinanceAdjustmentsRecordSettlementDtoKindEnum),
          ) as FinanceAdjustmentsRecordSettlementDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'reference_namespace':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                FinanceAdjustmentsRecordSettlementDtoReferenceNamespaceEnum),
          ) as FinanceAdjustmentsRecordSettlementDtoReferenceNamespaceEnum;
          result.referenceNamespace = valueDes;
          break;
        case r'reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reference = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'payer_text':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.payerText = valueDes;
          break;
        case r'payer_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.payerRef = valueDes;
          break;
        case r'captured_on':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.capturedOn = valueDes;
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
                FinanceAdjustmentsRecordSettlementDtoCurrencyEnum),
          ) as FinanceAdjustmentsRecordSettlementDtoCurrencyEnum;
          result.currency = valueDes;
          break;
        case r'custody_evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.custodyEvidenceRef = valueDes;
          break;
        case r'custody_holder_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.custodyHolderId = valueDes;
          break;
        case r'proposed_obligation_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.proposedObligationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsRecordSettlementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsRecordSettlementDtoBuilder();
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

class FinanceAdjustmentsRecordSettlementDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'cash')
  static const FinanceAdjustmentsRecordSettlementDtoKindEnum cash =
      _$financeAdjustmentsRecordSettlementDtoKindEnum_cash;
  @BuiltValueEnumConst(wireName: r'bank')
  static const FinanceAdjustmentsRecordSettlementDtoKindEnum bank =
      _$financeAdjustmentsRecordSettlementDtoKindEnum_bank;

  static Serializer<FinanceAdjustmentsRecordSettlementDtoKindEnum>
      get serializer =>
          _$financeAdjustmentsRecordSettlementDtoKindEnumSerializer;

  const FinanceAdjustmentsRecordSettlementDtoKindEnum._(String name)
      : super(name);

  static BuiltSet<FinanceAdjustmentsRecordSettlementDtoKindEnum> get values =>
      _$financeAdjustmentsRecordSettlementDtoKindEnumValues;
  static FinanceAdjustmentsRecordSettlementDtoKindEnum valueOf(String name) =>
      _$financeAdjustmentsRecordSettlementDtoKindEnumValueOf(name);
}

class FinanceAdjustmentsRecordSettlementDtoReferenceNamespaceEnum
    extends EnumClass {
  /// Must equal the namespace owned by `kind`
  @BuiltValueEnumConst(wireName: r'cash_receipt')
  static const FinanceAdjustmentsRecordSettlementDtoReferenceNamespaceEnum
      cashReceipt =
      _$financeAdjustmentsRecordSettlementDtoReferenceNamespaceEnum_cashReceipt;

  /// Must equal the namespace owned by `kind`
  @BuiltValueEnumConst(wireName: r'bank_reference')
  static const FinanceAdjustmentsRecordSettlementDtoReferenceNamespaceEnum
      bankReference =
      _$financeAdjustmentsRecordSettlementDtoReferenceNamespaceEnum_bankReference;

  static Serializer<FinanceAdjustmentsRecordSettlementDtoReferenceNamespaceEnum>
      get serializer =>
          _$financeAdjustmentsRecordSettlementDtoReferenceNamespaceEnumSerializer;

  const FinanceAdjustmentsRecordSettlementDtoReferenceNamespaceEnum._(
      String name)
      : super(name);

  static BuiltSet<FinanceAdjustmentsRecordSettlementDtoReferenceNamespaceEnum>
      get values =>
          _$financeAdjustmentsRecordSettlementDtoReferenceNamespaceEnumValues;
  static FinanceAdjustmentsRecordSettlementDtoReferenceNamespaceEnum valueOf(
          String name) =>
      _$financeAdjustmentsRecordSettlementDtoReferenceNamespaceEnumValueOf(
          name);
}

class FinanceAdjustmentsRecordSettlementDtoCurrencyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'AOA')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum AOA =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_AOA;
  @BuiltValueEnumConst(wireName: r'BIF')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum BIF =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_BIF;
  @BuiltValueEnumConst(wireName: r'BWP')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum BWP =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_BWP;
  @BuiltValueEnumConst(wireName: r'CDF')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum CDF =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_CDF;
  @BuiltValueEnumConst(wireName: r'CVE')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum CVE =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_CVE;
  @BuiltValueEnumConst(wireName: r'DJF')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum DJF =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_DJF;
  @BuiltValueEnumConst(wireName: r'DZD')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum DZD =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_DZD;
  @BuiltValueEnumConst(wireName: r'EGP')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum EGP =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_EGP;
  @BuiltValueEnumConst(wireName: r'ERN')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum ERN =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_ERN;
  @BuiltValueEnumConst(wireName: r'ETB')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum ETB =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_ETB;
  @BuiltValueEnumConst(wireName: r'EUR')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum EUR =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_EUR;
  @BuiltValueEnumConst(wireName: r'GBP')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum GBP =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_GBP;
  @BuiltValueEnumConst(wireName: r'GHS')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum GHS =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_GHS;
  @BuiltValueEnumConst(wireName: r'GMD')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum GMD =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_GMD;
  @BuiltValueEnumConst(wireName: r'GNF')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum GNF =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_GNF;
  @BuiltValueEnumConst(wireName: r'KES')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum KES =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_KES;
  @BuiltValueEnumConst(wireName: r'KMF')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum KMF =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_KMF;
  @BuiltValueEnumConst(wireName: r'LRD')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum LRD =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_LRD;
  @BuiltValueEnumConst(wireName: r'LSL')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum LSL =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_LSL;
  @BuiltValueEnumConst(wireName: r'LYD')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum LYD =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_LYD;
  @BuiltValueEnumConst(wireName: r'MAD')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum MAD =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_MAD;
  @BuiltValueEnumConst(wireName: r'MGA')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum MGA =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_MGA;
  @BuiltValueEnumConst(wireName: r'MRU')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum MRU =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_MRU;
  @BuiltValueEnumConst(wireName: r'MUR')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum MUR =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_MUR;
  @BuiltValueEnumConst(wireName: r'MWK')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum MWK =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_MWK;
  @BuiltValueEnumConst(wireName: r'MZN')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum MZN =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_MZN;
  @BuiltValueEnumConst(wireName: r'NAD')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum NAD =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_NAD;
  @BuiltValueEnumConst(wireName: r'NGN')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum NGN =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_NGN;
  @BuiltValueEnumConst(wireName: r'RWF')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum RWF =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_RWF;
  @BuiltValueEnumConst(wireName: r'SCR')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum SCR =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_SCR;
  @BuiltValueEnumConst(wireName: r'SDG')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum SDG =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_SDG;
  @BuiltValueEnumConst(wireName: r'SLE')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum SLE =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_SLE;
  @BuiltValueEnumConst(wireName: r'SOS')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum SOS =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_SOS;
  @BuiltValueEnumConst(wireName: r'SSP')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum SSP =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_SSP;
  @BuiltValueEnumConst(wireName: r'STN')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum STN =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_STN;
  @BuiltValueEnumConst(wireName: r'SZL')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum SZL =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_SZL;
  @BuiltValueEnumConst(wireName: r'TND')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum TND =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_TND;
  @BuiltValueEnumConst(wireName: r'TZS')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum TZS =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_TZS;
  @BuiltValueEnumConst(wireName: r'UGX')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum UGX =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_UGX;
  @BuiltValueEnumConst(wireName: r'USD')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum USD =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_USD;
  @BuiltValueEnumConst(wireName: r'XAF')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum XAF =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_XAF;
  @BuiltValueEnumConst(wireName: r'XOF')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum XOF =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_XOF;
  @BuiltValueEnumConst(wireName: r'ZAR')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum ZAR =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_ZAR;
  @BuiltValueEnumConst(wireName: r'ZMW')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum ZMW =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_ZMW;
  @BuiltValueEnumConst(wireName: r'ZWG')
  static const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum ZWG =
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnum_ZWG;

  static Serializer<FinanceAdjustmentsRecordSettlementDtoCurrencyEnum>
      get serializer =>
          _$financeAdjustmentsRecordSettlementDtoCurrencyEnumSerializer;

  const FinanceAdjustmentsRecordSettlementDtoCurrencyEnum._(String name)
      : super(name);

  static BuiltSet<FinanceAdjustmentsRecordSettlementDtoCurrencyEnum>
      get values => _$financeAdjustmentsRecordSettlementDtoCurrencyEnumValues;
  static FinanceAdjustmentsRecordSettlementDtoCurrencyEnum valueOf(
          String name) =>
      _$financeAdjustmentsRecordSettlementDtoCurrencyEnumValueOf(name);
}
