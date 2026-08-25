//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'mpesa_settings_dto.g.dart';

/// MpesaSettingsDto
///
/// Properties:
/// * [consumerKey]
/// * [consumerSecret]
/// * [businessShortcode]
/// * [passkey]
/// * [isSandbox]
/// * [isEnabled]
@BuiltValue()
abstract class MpesaSettingsDto
    implements Built<MpesaSettingsDto, MpesaSettingsDtoBuilder> {
  @BuiltValueField(wireName: r'consumer_key')
  String? get consumerKey;

  @BuiltValueField(wireName: r'consumer_secret')
  String? get consumerSecret;

  @BuiltValueField(wireName: r'business_shortcode')
  String? get businessShortcode;

  @BuiltValueField(wireName: r'passkey')
  String? get passkey;

  @BuiltValueField(wireName: r'is_sandbox')
  bool get isSandbox;

  @BuiltValueField(wireName: r'is_enabled')
  bool get isEnabled;

  MpesaSettingsDto._();

  factory MpesaSettingsDto([void updates(MpesaSettingsDtoBuilder b)]) =
      _$MpesaSettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MpesaSettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MpesaSettingsDto> get serializer =>
      _$MpesaSettingsDtoSerializer();
}

class _$MpesaSettingsDtoSerializer
    implements PrimitiveSerializer<MpesaSettingsDto> {
  @override
  final Iterable<Type> types = const [MpesaSettingsDto, _$MpesaSettingsDto];

  @override
  final String wireName = r'MpesaSettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MpesaSettingsDto object, {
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
    yield r'is_sandbox';
    yield serializers.serialize(
      object.isSandbox,
      specifiedType: const FullType(bool),
    );
    yield r'is_enabled';
    yield serializers.serialize(
      object.isEnabled,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MpesaSettingsDto object, {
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
    required MpesaSettingsDtoBuilder result,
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
        case r'is_sandbox':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isSandbox = valueDes;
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
  MpesaSettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MpesaSettingsDtoBuilder();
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
