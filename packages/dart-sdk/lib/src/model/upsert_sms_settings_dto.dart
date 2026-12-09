//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_sms_settings_dto.g.dart';

/// UpsertSmsSettingsDto
///
/// Properties:
/// * [provider] - SMS provider name
/// * [apiKey] - API key for the SMS provider
/// * [senderId] - Sender ID for outgoing messages
/// * [isActive] - Whether SMS integration is active
/// * [dailyLimit] - Maximum number of SMS per day
@BuiltValue()
abstract class UpsertSmsSettingsDto
    implements Built<UpsertSmsSettingsDto, UpsertSmsSettingsDtoBuilder> {
  /// SMS provider name
  @BuiltValueField(wireName: r'provider')
  String get provider;

  /// API key for the SMS provider
  @BuiltValueField(wireName: r'api_key')
  String? get apiKey;

  /// Sender ID for outgoing messages
  @BuiltValueField(wireName: r'sender_id')
  String? get senderId;

  /// Whether SMS integration is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Maximum number of SMS per day
  @BuiltValueField(wireName: r'daily_limit')
  num? get dailyLimit;

  UpsertSmsSettingsDto._();

  factory UpsertSmsSettingsDto([void updates(UpsertSmsSettingsDtoBuilder b)]) =
      _$UpsertSmsSettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertSmsSettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertSmsSettingsDto> get serializer =>
      _$UpsertSmsSettingsDtoSerializer();
}

class _$UpsertSmsSettingsDtoSerializer
    implements PrimitiveSerializer<UpsertSmsSettingsDto> {
  @override
  final Iterable<Type> types = const [
    UpsertSmsSettingsDto,
    _$UpsertSmsSettingsDto,
  ];

  @override
  final String wireName = r'UpsertSmsSettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertSmsSettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(String),
    );
    if (object.apiKey != null) {
      yield r'api_key';
      yield serializers.serialize(
        object.apiKey,
        specifiedType: const FullType(String),
      );
    }
    if (object.senderId != null) {
      yield r'sender_id';
      yield serializers.serialize(
        object.senderId,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
    if (object.dailyLimit != null) {
      yield r'daily_limit';
      yield serializers.serialize(
        object.dailyLimit,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpsertSmsSettingsDto object, {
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
    required UpsertSmsSettingsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provider = valueDes;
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
        case r'sender_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.senderId = valueDes;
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
        case r'daily_limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.dailyLimit = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpsertSmsSettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertSmsSettingsDtoBuilder();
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
