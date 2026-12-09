//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'configure_payment_gateway_dto.g.dart';

/// ConfigurePaymentGatewayDto
///
/// Properties:
/// * [consumerKey] - M-Pesa consumer key
/// * [consumerSecret] - M-Pesa consumer secret
/// * [businessShortcode] - M-Pesa business short code
/// * [passkey] - M-Pesa passkey
/// * [publishableKey] - Stripe publishable key
/// * [secretKey] - Stripe secret key
/// * [webhookSecret] - Stripe webhook signing secret
/// * [apiKey] - Mobile-money API key
/// * [subscriptionKey] - Mobile-money subscription key
/// * [collectionUrl] - Mobile-money request-to-pay collection endpoint (https)
/// * [currency] - Gateway settlement currency (ISO 4217 alphabetic code)
/// * [isSandbox] - Use the provider sandbox environment
/// * [isTestMode] - Use the provider test environment
@BuiltValue()
abstract class ConfigurePaymentGatewayDto
    implements
        Built<ConfigurePaymentGatewayDto, ConfigurePaymentGatewayDtoBuilder> {
  /// M-Pesa consumer key
  @BuiltValueField(wireName: r'consumer_key')
  String? get consumerKey;

  /// M-Pesa consumer secret
  @BuiltValueField(wireName: r'consumer_secret')
  String? get consumerSecret;

  /// M-Pesa business short code
  @BuiltValueField(wireName: r'business_shortcode')
  String? get businessShortcode;

  /// M-Pesa passkey
  @BuiltValueField(wireName: r'passkey')
  String? get passkey;

  /// Stripe publishable key
  @BuiltValueField(wireName: r'publishable_key')
  String? get publishableKey;

  /// Stripe secret key
  @BuiltValueField(wireName: r'secret_key')
  String? get secretKey;

  /// Stripe webhook signing secret
  @BuiltValueField(wireName: r'webhook_secret')
  String? get webhookSecret;

  /// Mobile-money API key
  @BuiltValueField(wireName: r'api_key')
  String? get apiKey;

  /// Mobile-money subscription key
  @BuiltValueField(wireName: r'subscription_key')
  String? get subscriptionKey;

  /// Mobile-money request-to-pay collection endpoint (https)
  @BuiltValueField(wireName: r'collection_url')
  String? get collectionUrl;

  /// Gateway settlement currency (ISO 4217 alphabetic code)
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Use the provider sandbox environment
  @BuiltValueField(wireName: r'is_sandbox')
  bool? get isSandbox;

  /// Use the provider test environment
  @BuiltValueField(wireName: r'is_test_mode')
  bool? get isTestMode;

  ConfigurePaymentGatewayDto._();

  factory ConfigurePaymentGatewayDto([
    void updates(ConfigurePaymentGatewayDtoBuilder b),
  ]) = _$ConfigurePaymentGatewayDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConfigurePaymentGatewayDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConfigurePaymentGatewayDto> get serializer =>
      _$ConfigurePaymentGatewayDtoSerializer();
}

class _$ConfigurePaymentGatewayDtoSerializer
    implements PrimitiveSerializer<ConfigurePaymentGatewayDto> {
  @override
  final Iterable<Type> types = const [
    ConfigurePaymentGatewayDto,
    _$ConfigurePaymentGatewayDto,
  ];

  @override
  final String wireName = r'ConfigurePaymentGatewayDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConfigurePaymentGatewayDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.consumerKey != null) {
      yield r'consumer_key';
      yield serializers.serialize(
        object.consumerKey,
        specifiedType: const FullType(String),
      );
    }
    if (object.consumerSecret != null) {
      yield r'consumer_secret';
      yield serializers.serialize(
        object.consumerSecret,
        specifiedType: const FullType(String),
      );
    }
    if (object.businessShortcode != null) {
      yield r'business_shortcode';
      yield serializers.serialize(
        object.businessShortcode,
        specifiedType: const FullType(String),
      );
    }
    if (object.passkey != null) {
      yield r'passkey';
      yield serializers.serialize(
        object.passkey,
        specifiedType: const FullType(String),
      );
    }
    if (object.publishableKey != null) {
      yield r'publishable_key';
      yield serializers.serialize(
        object.publishableKey,
        specifiedType: const FullType(String),
      );
    }
    if (object.secretKey != null) {
      yield r'secret_key';
      yield serializers.serialize(
        object.secretKey,
        specifiedType: const FullType(String),
      );
    }
    if (object.webhookSecret != null) {
      yield r'webhook_secret';
      yield serializers.serialize(
        object.webhookSecret,
        specifiedType: const FullType(String),
      );
    }
    if (object.apiKey != null) {
      yield r'api_key';
      yield serializers.serialize(
        object.apiKey,
        specifiedType: const FullType(String),
      );
    }
    if (object.subscriptionKey != null) {
      yield r'subscription_key';
      yield serializers.serialize(
        object.subscriptionKey,
        specifiedType: const FullType(String),
      );
    }
    if (object.collectionUrl != null) {
      yield r'collection_url';
      yield serializers.serialize(
        object.collectionUrl,
        specifiedType: const FullType(String),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.isSandbox != null) {
      yield r'is_sandbox';
      yield serializers.serialize(
        object.isSandbox,
        specifiedType: const FullType(bool),
      );
    }
    if (object.isTestMode != null) {
      yield r'is_test_mode';
      yield serializers.serialize(
        object.isTestMode,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ConfigurePaymentGatewayDto object, {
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
    required ConfigurePaymentGatewayDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'consumer_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.consumerKey = valueDes;
          break;
        case r'consumer_secret':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.consumerSecret = valueDes;
          break;
        case r'business_shortcode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.businessShortcode = valueDes;
          break;
        case r'passkey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.passkey = valueDes;
          break;
        case r'publishable_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publishableKey = valueDes;
          break;
        case r'secret_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.secretKey = valueDes;
          break;
        case r'webhook_secret':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.webhookSecret = valueDes;
          break;
        case r'api_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.apiKey = valueDes;
          break;
        case r'subscription_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subscriptionKey = valueDes;
          break;
        case r'collection_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.collectionUrl = valueDes;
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
        case r'is_sandbox':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isSandbox = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConfigurePaymentGatewayDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConfigurePaymentGatewayDtoBuilder();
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
