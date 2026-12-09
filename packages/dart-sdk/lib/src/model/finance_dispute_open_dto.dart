//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_dispute_open_dto.g.dart';

/// FinanceDisputeOpenDto
///
/// Properties:
/// * [intentId] - Client intent id (ZERO_OR_ONE)
/// * [paymentId] - Disputed settlement (payment) id
/// * [amount]
/// * [currency]
/// * [reason]
/// * [responseDeadline] - Response deadline as recorded from the dispute notice
@BuiltValue()
abstract class FinanceDisputeOpenDto
    implements Built<FinanceDisputeOpenDto, FinanceDisputeOpenDtoBuilder> {
  /// Client intent id (ZERO_OR_ONE)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Disputed settlement (payment) id
  @BuiltValueField(wireName: r'payment_id')
  String get paymentId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Response deadline as recorded from the dispute notice
  @BuiltValueField(wireName: r'response_deadline')
  Date? get responseDeadline;

  FinanceDisputeOpenDto._();

  factory FinanceDisputeOpenDto([
    void updates(FinanceDisputeOpenDtoBuilder b),
  ]) = _$FinanceDisputeOpenDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceDisputeOpenDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceDisputeOpenDto> get serializer =>
      _$FinanceDisputeOpenDtoSerializer();
}

class _$FinanceDisputeOpenDtoSerializer
    implements PrimitiveSerializer<FinanceDisputeOpenDto> {
  @override
  final Iterable<Type> types = const [
    FinanceDisputeOpenDto,
    _$FinanceDisputeOpenDto,
  ];

  @override
  final String wireName = r'FinanceDisputeOpenDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceDisputeOpenDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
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
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.responseDeadline != null) {
      yield r'response_deadline';
      yield serializers.serialize(
        object.responseDeadline,
        specifiedType: const FullType(Date),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceDisputeOpenDto object, {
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
    required FinanceDisputeOpenDtoBuilder result,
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
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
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
        case r'response_deadline':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.responseDeadline = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceDisputeOpenDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceDisputeOpenDtoBuilder();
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
