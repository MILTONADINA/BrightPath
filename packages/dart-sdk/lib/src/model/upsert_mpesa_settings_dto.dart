//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_mpesa_settings_dto.g.dart';

/// UpsertMpesaSettingsDto
///
/// Properties:
/// * [consumerKey] - M-Pesa consumer key
/// * [consumerSecret] - M-Pesa consumer secret
/// * [passkey] - M-Pesa passkey
/// * [environment] - M-Pesa environment (sandbox or production)
/// * [shortcode] - M-Pesa shortcode
/// * [isEnabled] - Enable M-Pesa charge initiation
@BuiltValue()
abstract class UpsertMpesaSettingsDto
    implements Built<UpsertMpesaSettingsDto, UpsertMpesaSettingsDtoBuilder> {
  /// M-Pesa consumer key
  @BuiltValueField(wireName: r'consumer_key')
  String get consumerKey;

  /// M-Pesa consumer secret
  @BuiltValueField(wireName: r'consumer_secret')
  String? get consumerSecret;

  /// M-Pesa passkey
  @BuiltValueField(wireName: r'passkey')
  String? get passkey;

  /// M-Pesa environment (sandbox or production)
  @BuiltValueField(wireName: r'environment')
  String? get environment;

  /// M-Pesa shortcode
  @BuiltValueField(wireName: r'shortcode')
  String? get shortcode;

  /// Enable M-Pesa charge initiation
  @BuiltValueField(wireName: r'is_enabled')
  bool? get isEnabled;

  UpsertMpesaSettingsDto._();

  factory UpsertMpesaSettingsDto([
    void updates(UpsertMpesaSettingsDtoBuilder b),
  ]) = _$UpsertMpesaSettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertMpesaSettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertMpesaSettingsDto> get serializer =>
      _$UpsertMpesaSettingsDtoSerializer();
}

class _$UpsertMpesaSettingsDtoSerializer
    implements PrimitiveSerializer<UpsertMpesaSettingsDto> {
  @override
  final Iterable<Type> types = const [
    UpsertMpesaSettingsDto,
    _$UpsertMpesaSettingsDto,
  ];

  @override
  final String wireName = r'UpsertMpesaSettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertMpesaSettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'consumer_key';
    yield serializers.serialize(
      object.consumerKey,
      specifiedType: const FullType(String),
    );
    if (object.consumerSecret != null) {
      yield r'consumer_secret';
      yield serializers.serialize(
        object.consumerSecret,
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
    if (object.environment != null) {
      yield r'environment';
      yield serializers.serialize(
        object.environment,
        specifiedType: const FullType(String),
      );
    }
    if (object.shortcode != null) {
      yield r'shortcode';
      yield serializers.serialize(
        object.shortcode,
        specifiedType: const FullType(String),
      );
    }
    if (object.isEnabled != null) {
      yield r'is_enabled';
      yield serializers.serialize(
        object.isEnabled,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpsertMpesaSettingsDto object, {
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
    required UpsertMpesaSettingsDtoBuilder result,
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
        case r'passkey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.passkey = valueDes;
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
        case r'shortcode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.shortcode = valueDes;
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
  UpsertMpesaSettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertMpesaSettingsDtoBuilder();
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
