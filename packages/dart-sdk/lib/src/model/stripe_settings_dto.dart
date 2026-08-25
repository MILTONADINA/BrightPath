//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'stripe_settings_dto.g.dart';

/// StripeSettingsDto
///
/// Properties:
/// * [publishableKey]
/// * [secretKey]
/// * [webhookSecret]
/// * [isTestMode]
/// * [isEnabled]
@BuiltValue()
abstract class StripeSettingsDto
    implements Built<StripeSettingsDto, StripeSettingsDtoBuilder> {
  @BuiltValueField(wireName: r'publishable_key')
  String? get publishableKey;

  @BuiltValueField(wireName: r'secret_key')
  String? get secretKey;

  @BuiltValueField(wireName: r'webhook_secret')
  String? get webhookSecret;

  @BuiltValueField(wireName: r'is_test_mode')
  bool? get isTestMode;

  @BuiltValueField(wireName: r'is_enabled')
  bool get isEnabled;

  StripeSettingsDto._();

  factory StripeSettingsDto([void updates(StripeSettingsDtoBuilder b)]) =
      _$StripeSettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StripeSettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StripeSettingsDto> get serializer =>
      _$StripeSettingsDtoSerializer();
}

class _$StripeSettingsDtoSerializer
    implements PrimitiveSerializer<StripeSettingsDto> {
  @override
  final Iterable<Type> types = const [StripeSettingsDto, _$StripeSettingsDto];

  @override
  final String wireName = r'StripeSettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StripeSettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    if (object.isTestMode != null) {
      yield r'is_test_mode';
      yield serializers.serialize(
        object.isTestMode,
        specifiedType: const FullType(bool),
      );
    }
    yield r'is_enabled';
    yield serializers.serialize(
      object.isEnabled,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StripeSettingsDto object, {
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
    required StripeSettingsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'is_test_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isTestMode = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StripeSettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StripeSettingsDtoBuilder();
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
