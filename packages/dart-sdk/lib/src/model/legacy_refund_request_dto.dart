//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'legacy_refund_request_dto.g.dart';

/// LegacyRefundRequestDto
///
/// Properties:
/// * [paymentId] - UUID of the legacy payment
/// * [amount]
/// * [reason]
/// * [refundMethod] - Legacy refund rail; defaults to the source payment method. Only cash and bank_transfer are admitted destinations
/// * [currency] - Optional client currency; refused when it is not the source settlement currency
/// * [destinationRef] - Bank destination reference; required for a bank refund
/// * [custodyEvidenceRef] - Cash payout custody evidence; required for a cash refund
/// * [evidenceRef] - Supporting evidence reference held by the school
@BuiltValue()
abstract class LegacyRefundRequestDto
    implements Built<LegacyRefundRequestDto, LegacyRefundRequestDtoBuilder> {
  /// UUID of the legacy payment
  @BuiltValueField(wireName: r'payment_id')
  String get paymentId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Legacy refund rail; defaults to the source payment method. Only cash and bank_transfer are admitted destinations
  @BuiltValueField(wireName: r'refund_method')
  LegacyRefundRequestDtoRefundMethodEnum? get refundMethod;
  // enum refundMethodEnum {  mpesa,  bank_transfer,  cash,  credit_note,  };

  /// Optional client currency; refused when it is not the source settlement currency
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Bank destination reference; required for a bank refund
  @BuiltValueField(wireName: r'destination_ref')
  String? get destinationRef;

  /// Cash payout custody evidence; required for a cash refund
  @BuiltValueField(wireName: r'custody_evidence_ref')
  String? get custodyEvidenceRef;

  /// Supporting evidence reference held by the school
  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  LegacyRefundRequestDto._();

  factory LegacyRefundRequestDto([
    void updates(LegacyRefundRequestDtoBuilder b),
  ]) = _$LegacyRefundRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LegacyRefundRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LegacyRefundRequestDto> get serializer =>
      _$LegacyRefundRequestDtoSerializer();
}

class _$LegacyRefundRequestDtoSerializer
    implements PrimitiveSerializer<LegacyRefundRequestDto> {
  @override
  final Iterable<Type> types = const [
    LegacyRefundRequestDto,
    _$LegacyRefundRequestDto,
  ];

  @override
  final String wireName = r'LegacyRefundRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LegacyRefundRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'payment_id';
    yield serializers.serialize(
      object.paymentId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.refundMethod != null) {
      yield r'refund_method';
      yield serializers.serialize(
        object.refundMethod,
        specifiedType: const FullType(LegacyRefundRequestDtoRefundMethodEnum),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.destinationRef != null) {
      yield r'destination_ref';
      yield serializers.serialize(
        object.destinationRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.custodyEvidenceRef != null) {
      yield r'custody_evidence_ref';
      yield serializers.serialize(
        object.custodyEvidenceRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LegacyRefundRequestDto object, {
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
    required LegacyRefundRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'payment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentId = valueDes;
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'refund_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LegacyRefundRequestDtoRefundMethodEnum,
                    ),
                  )
                  as LegacyRefundRequestDtoRefundMethodEnum;
          result.refundMethod = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'destination_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destinationRef = valueDes;
          break;
        case r'custody_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodyEvidenceRef = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LegacyRefundRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LegacyRefundRequestDtoBuilder();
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

class LegacyRefundRequestDtoRefundMethodEnum extends EnumClass {
  /// Legacy refund rail; defaults to the source payment method. Only cash and bank_transfer are admitted destinations
  @BuiltValueEnumConst(wireName: r'mpesa')
  static const LegacyRefundRequestDtoRefundMethodEnum mpesa =
      _$legacyRefundRequestDtoRefundMethodEnum_mpesa;

  /// Legacy refund rail; defaults to the source payment method. Only cash and bank_transfer are admitted destinations
  @BuiltValueEnumConst(wireName: r'bank_transfer')
  static const LegacyRefundRequestDtoRefundMethodEnum bankTransfer =
      _$legacyRefundRequestDtoRefundMethodEnum_bankTransfer;

  /// Legacy refund rail; defaults to the source payment method. Only cash and bank_transfer are admitted destinations
  @BuiltValueEnumConst(wireName: r'cash')
  static const LegacyRefundRequestDtoRefundMethodEnum cash =
      _$legacyRefundRequestDtoRefundMethodEnum_cash;

  /// Legacy refund rail; defaults to the source payment method. Only cash and bank_transfer are admitted destinations
  @BuiltValueEnumConst(wireName: r'credit_note')
  static const LegacyRefundRequestDtoRefundMethodEnum creditNote =
      _$legacyRefundRequestDtoRefundMethodEnum_creditNote;

  static Serializer<LegacyRefundRequestDtoRefundMethodEnum> get serializer =>
      _$legacyRefundRequestDtoRefundMethodEnumSerializer;

  const LegacyRefundRequestDtoRefundMethodEnum._(String name) : super(name);

  static BuiltSet<LegacyRefundRequestDtoRefundMethodEnum> get values =>
      _$legacyRefundRequestDtoRefundMethodEnumValues;
  static LegacyRefundRequestDtoRefundMethodEnum valueOf(String name) =>
      _$legacyRefundRequestDtoRefundMethodEnumValueOf(name);
}
