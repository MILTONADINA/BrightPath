//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_gateway_cursor_item_dto.g.dart';

/// PaymentGatewayCursorItemDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [provider]
/// * [type]
/// * [environment]
/// * [isActive]
/// * [isEnabled]
/// * [isDefault]
/// * [isTestMode]
/// * [isConfigured]
/// * [createdAt]
@BuiltValue()
abstract class PaymentGatewayCursorItemDto
    implements
        Built<PaymentGatewayCursorItemDto, PaymentGatewayCursorItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'provider')
  String get provider;

  @BuiltValueField(wireName: r'type')
  PaymentGatewayCursorItemDtoTypeEnum get type;
  // enum typeEnum {  stripe,  mpesa,  paypal,  manual,  };

  @BuiltValueField(wireName: r'environment')
  String get environment;

  @BuiltValueField(wireName: r'is_active')
  bool get isActive;

  @BuiltValueField(wireName: r'is_enabled')
  bool get isEnabled;

  @BuiltValueField(wireName: r'is_default')
  bool get isDefault;

  @BuiltValueField(wireName: r'is_test_mode')
  bool get isTestMode;

  @BuiltValueField(wireName: r'is_configured')
  bool get isConfigured;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  PaymentGatewayCursorItemDto._();

  factory PaymentGatewayCursorItemDto([
    void updates(PaymentGatewayCursorItemDtoBuilder b),
  ]) = _$PaymentGatewayCursorItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentGatewayCursorItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentGatewayCursorItemDto> get serializer =>
      _$PaymentGatewayCursorItemDtoSerializer();
}

class _$PaymentGatewayCursorItemDtoSerializer
    implements PrimitiveSerializer<PaymentGatewayCursorItemDto> {
  @override
  final Iterable<Type> types = const [
    PaymentGatewayCursorItemDto,
    _$PaymentGatewayCursorItemDto,
  ];

  @override
  final String wireName = r'PaymentGatewayCursorItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentGatewayCursorItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(PaymentGatewayCursorItemDtoTypeEnum),
    );
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(String),
    );
    yield r'is_active';
    yield serializers.serialize(
      object.isActive,
      specifiedType: const FullType(bool),
    );
    yield r'is_enabled';
    yield serializers.serialize(
      object.isEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'is_default';
    yield serializers.serialize(
      object.isDefault,
      specifiedType: const FullType(bool),
    );
    yield r'is_test_mode';
    yield serializers.serialize(
      object.isTestMode,
      specifiedType: const FullType(bool),
    );
    yield r'is_configured';
    yield serializers.serialize(
      object.isConfigured,
      specifiedType: const FullType(bool),
    );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentGatewayCursorItemDto object, {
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
    required PaymentGatewayCursorItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
        case r'provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provider = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PaymentGatewayCursorItemDtoTypeEnum,
                    ),
                  )
                  as PaymentGatewayCursorItemDtoTypeEnum;
          result.type = valueDes;
          break;
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.environment = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        case r'is_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isEnabled = valueDes;
          break;
        case r'is_default':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isDefault = valueDes;
          break;
        case r'is_test_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isTestMode = valueDes;
          break;
        case r'is_configured':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isConfigured = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PaymentGatewayCursorItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentGatewayCursorItemDtoBuilder();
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

class PaymentGatewayCursorItemDtoTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'stripe')
  static const PaymentGatewayCursorItemDtoTypeEnum stripe =
      _$paymentGatewayCursorItemDtoTypeEnum_stripe;
  @BuiltValueEnumConst(wireName: r'mpesa')
  static const PaymentGatewayCursorItemDtoTypeEnum mpesa =
      _$paymentGatewayCursorItemDtoTypeEnum_mpesa;
  @BuiltValueEnumConst(wireName: r'paypal')
  static const PaymentGatewayCursorItemDtoTypeEnum paypal =
      _$paymentGatewayCursorItemDtoTypeEnum_paypal;
  @BuiltValueEnumConst(wireName: r'manual')
  static const PaymentGatewayCursorItemDtoTypeEnum manual =
      _$paymentGatewayCursorItemDtoTypeEnum_manual;

  static Serializer<PaymentGatewayCursorItemDtoTypeEnum> get serializer =>
      _$paymentGatewayCursorItemDtoTypeEnumSerializer;

  const PaymentGatewayCursorItemDtoTypeEnum._(String name) : super(name);

  static BuiltSet<PaymentGatewayCursorItemDtoTypeEnum> get values =>
      _$paymentGatewayCursorItemDtoTypeEnumValues;
  static PaymentGatewayCursorItemDtoTypeEnum valueOf(String name) =>
      _$paymentGatewayCursorItemDtoTypeEnumValueOf(name);
}
