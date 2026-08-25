//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_subscription_payment_dto.g.dart';

/// RecordSubscriptionPaymentDto
///
/// Properties:
/// * [amount]
/// * [method]
/// * [transactionId] - Stable external transaction or client operation id
@BuiltValue()
abstract class RecordSubscriptionPaymentDto
    implements
        Built<
          RecordSubscriptionPaymentDto,
          RecordSubscriptionPaymentDtoBuilder
        > {
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'method')
  RecordSubscriptionPaymentDtoMethodEnum get method;
  // enum methodEnum {  cash,  bank,  bank_transfer,  cheque,  card,  mpesa,  manual_adjustment,  };

  /// Stable external transaction or client operation id
  @BuiltValueField(wireName: r'transactionId')
  String get transactionId;

  RecordSubscriptionPaymentDto._();

  factory RecordSubscriptionPaymentDto([
    void updates(RecordSubscriptionPaymentDtoBuilder b),
  ]) = _$RecordSubscriptionPaymentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordSubscriptionPaymentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordSubscriptionPaymentDto> get serializer =>
      _$RecordSubscriptionPaymentDtoSerializer();
}

class _$RecordSubscriptionPaymentDtoSerializer
    implements PrimitiveSerializer<RecordSubscriptionPaymentDto> {
  @override
  final Iterable<Type> types = const [
    RecordSubscriptionPaymentDto,
    _$RecordSubscriptionPaymentDto,
  ];

  @override
  final String wireName = r'RecordSubscriptionPaymentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordSubscriptionPaymentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType: const FullType(RecordSubscriptionPaymentDtoMethodEnum),
    );
    yield r'transactionId';
    yield serializers.serialize(
      object.transactionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordSubscriptionPaymentDto object, {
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
    required RecordSubscriptionPaymentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordSubscriptionPaymentDtoMethodEnum,
                    ),
                  )
                  as RecordSubscriptionPaymentDtoMethodEnum;
          result.method = valueDes;
          break;
        case r'transactionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.transactionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordSubscriptionPaymentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordSubscriptionPaymentDtoBuilder();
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

class RecordSubscriptionPaymentDtoMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'cash')
  static const RecordSubscriptionPaymentDtoMethodEnum cash =
      _$recordSubscriptionPaymentDtoMethodEnum_cash;
  @BuiltValueEnumConst(wireName: r'bank')
  static const RecordSubscriptionPaymentDtoMethodEnum bank =
      _$recordSubscriptionPaymentDtoMethodEnum_bank;
  @BuiltValueEnumConst(wireName: r'bank_transfer')
  static const RecordSubscriptionPaymentDtoMethodEnum bankTransfer =
      _$recordSubscriptionPaymentDtoMethodEnum_bankTransfer;
  @BuiltValueEnumConst(wireName: r'cheque')
  static const RecordSubscriptionPaymentDtoMethodEnum cheque =
      _$recordSubscriptionPaymentDtoMethodEnum_cheque;
  @BuiltValueEnumConst(wireName: r'card')
  static const RecordSubscriptionPaymentDtoMethodEnum card =
      _$recordSubscriptionPaymentDtoMethodEnum_card;
  @BuiltValueEnumConst(wireName: r'mpesa')
  static const RecordSubscriptionPaymentDtoMethodEnum mpesa =
      _$recordSubscriptionPaymentDtoMethodEnum_mpesa;
  @BuiltValueEnumConst(wireName: r'manual_adjustment')
  static const RecordSubscriptionPaymentDtoMethodEnum manualAdjustment =
      _$recordSubscriptionPaymentDtoMethodEnum_manualAdjustment;

  static Serializer<RecordSubscriptionPaymentDtoMethodEnum> get serializer =>
      _$recordSubscriptionPaymentDtoMethodEnumSerializer;

  const RecordSubscriptionPaymentDtoMethodEnum._(String name) : super(name);

  static BuiltSet<RecordSubscriptionPaymentDtoMethodEnum> get values =>
      _$recordSubscriptionPaymentDtoMethodEnumValues;
  static RecordSubscriptionPaymentDtoMethodEnum valueOf(String name) =>
      _$recordSubscriptionPaymentDtoMethodEnumValueOf(name);
}
