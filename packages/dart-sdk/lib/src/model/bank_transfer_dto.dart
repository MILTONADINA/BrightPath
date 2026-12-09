//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bank_transfer_dto.g.dart';

/// BankTransferDto
///
/// Properties:
/// * [invoiceId]
/// * [amount]
/// * [paymentReference] - Bank transaction reference the payer enters from their bank
/// * [notes] - Free-text notes from the payer
/// * [bankAccountId] - Which configured school bank account the transfer targeted
@BuiltValue()
abstract class BankTransferDto
    implements Built<BankTransferDto, BankTransferDtoBuilder> {
  @BuiltValueField(wireName: r'invoice_id')
  String get invoiceId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Bank transaction reference the payer enters from their bank
  @BuiltValueField(wireName: r'payment_reference')
  String get paymentReference;

  /// Free-text notes from the payer
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Which configured school bank account the transfer targeted
  @BuiltValueField(wireName: r'bank_account_id')
  String get bankAccountId;

  BankTransferDto._();

  factory BankTransferDto([void updates(BankTransferDtoBuilder b)]) =
      _$BankTransferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BankTransferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BankTransferDto> get serializer =>
      _$BankTransferDtoSerializer();
}

class _$BankTransferDtoSerializer
    implements PrimitiveSerializer<BankTransferDto> {
  @override
  final Iterable<Type> types = const [BankTransferDto, _$BankTransferDto];

  @override
  final String wireName = r'BankTransferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BankTransferDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoice_id';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'payment_reference';
    yield serializers.serialize(
      object.paymentReference,
      specifiedType: const FullType(String),
    );
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    yield r'bank_account_id';
    yield serializers.serialize(
      object.bankAccountId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BankTransferDto object, {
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
    required BankTransferDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invoice_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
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
        case r'payment_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentReference = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'bank_account_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bankAccountId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BankTransferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BankTransferDtoBuilder();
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
