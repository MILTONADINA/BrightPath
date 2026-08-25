//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_payment_event_dto.g.dart';

/// CreatePaymentEventDto
///
/// Properties:
/// * [paymentType] - e.g. subscription
/// * [paymentMethod] - e.g. bank_transfer
/// * [amount] - Exact decimal amount (>= 0)
/// * [currency] - ISO currency code
/// * [status]
/// * [transactionId]
/// * [description]
@BuiltValue()
abstract class CreatePaymentEventDto
    implements Built<CreatePaymentEventDto, CreatePaymentEventDtoBuilder> {
  /// e.g. subscription
  @BuiltValueField(wireName: r'payment_type')
  String get paymentType;

  /// e.g. bank_transfer
  @BuiltValueField(wireName: r'payment_method')
  String get paymentMethod;

  /// Exact decimal amount (>= 0)
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// ISO currency code
  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'status')
  CreatePaymentEventDtoStatusEnum get status;
  // enum statusEnum {  completed,  failed,  pending,  };

  @BuiltValueField(wireName: r'transaction_id')
  String? get transactionId;

  @BuiltValueField(wireName: r'description')
  String? get description;

  CreatePaymentEventDto._();

  factory CreatePaymentEventDto([
    void updates(CreatePaymentEventDtoBuilder b),
  ]) = _$CreatePaymentEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePaymentEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePaymentEventDto> get serializer =>
      _$CreatePaymentEventDtoSerializer();
}

class _$CreatePaymentEventDtoSerializer
    implements PrimitiveSerializer<CreatePaymentEventDto> {
  @override
  final Iterable<Type> types = const [
    CreatePaymentEventDto,
    _$CreatePaymentEventDto,
  ];

  @override
  final String wireName = r'CreatePaymentEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePaymentEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'payment_type';
    yield serializers.serialize(
      object.paymentType,
      specifiedType: const FullType(String),
    );
    yield r'payment_method';
    yield serializers.serialize(
      object.paymentMethod,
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
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(CreatePaymentEventDtoStatusEnum),
    );
    if (object.transactionId != null) {
      yield r'transaction_id';
      yield serializers.serialize(
        object.transactionId,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePaymentEventDto object, {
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
    required CreatePaymentEventDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'payment_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentType = valueDes;
          break;
        case r'payment_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentMethod = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreatePaymentEventDtoStatusEnum,
                    ),
                  )
                  as CreatePaymentEventDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'transaction_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.transactionId = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePaymentEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePaymentEventDtoBuilder();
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

class CreatePaymentEventDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'completed')
  static const CreatePaymentEventDtoStatusEnum completed =
      _$createPaymentEventDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'failed')
  static const CreatePaymentEventDtoStatusEnum failed =
      _$createPaymentEventDtoStatusEnum_failed;
  @BuiltValueEnumConst(wireName: r'pending')
  static const CreatePaymentEventDtoStatusEnum pending =
      _$createPaymentEventDtoStatusEnum_pending;

  static Serializer<CreatePaymentEventDtoStatusEnum> get serializer =>
      _$createPaymentEventDtoStatusEnumSerializer;

  const CreatePaymentEventDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CreatePaymentEventDtoStatusEnum> get values =>
      _$createPaymentEventDtoStatusEnumValues;
  static CreatePaymentEventDtoStatusEnum valueOf(String name) =>
      _$createPaymentEventDtoStatusEnumValueOf(name);
}
