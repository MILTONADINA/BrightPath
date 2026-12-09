//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upsert_ai_settings_dto.g.dart';

/// UpsertAISettingsDto
///
/// Properties:
/// * [featureKey] - AI feature key
/// * [isEnabled] - Whether the feature is enabled
/// * [provider] - AI provider name
/// * [model] - AI model name
/// * [settings] - Provider-specific settings object
/// * [usageLimits] - Usage limits configuration
@BuiltValue()
abstract class UpsertAISettingsDto
    implements Built<UpsertAISettingsDto, UpsertAISettingsDtoBuilder> {
  /// AI feature key
  @BuiltValueField(wireName: r'feature_key')
  String get featureKey;

  /// Whether the feature is enabled
  @BuiltValueField(wireName: r'is_enabled')
  bool? get isEnabled;

  /// AI provider name
  @BuiltValueField(wireName: r'provider')
  String? get provider;

  /// AI model name
  @BuiltValueField(wireName: r'model')
  String? get model;

  /// Provider-specific settings object
  @BuiltValueField(wireName: r'settings')
  JsonObject? get settings;

  /// Usage limits configuration
  @BuiltValueField(wireName: r'usage_limits')
  JsonObject? get usageLimits;

  UpsertAISettingsDto._();

  factory UpsertAISettingsDto([void updates(UpsertAISettingsDtoBuilder b)]) =
      _$UpsertAISettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpsertAISettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpsertAISettingsDto> get serializer =>
      _$UpsertAISettingsDtoSerializer();
}

class _$UpsertAISettingsDtoSerializer
    implements PrimitiveSerializer<UpsertAISettingsDto> {
  @override
  final Iterable<Type> types = const [
    UpsertAISettingsDto,
    _$UpsertAISettingsDto,
  ];

  @override
  final String wireName = r'UpsertAISettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpsertAISettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'feature_key';
    yield serializers.serialize(
      object.featureKey,
      specifiedType: const FullType(String),
    );
    if (object.isEnabled != null) {
      yield r'is_enabled';
      yield serializers.serialize(
        object.isEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.provider != null) {
      yield r'provider';
      yield serializers.serialize(
        object.provider,
        specifiedType: const FullType(String),
      );
    }
    if (object.model != null) {
      yield r'model';
      yield serializers.serialize(
        object.model,
        specifiedType: const FullType(String),
      );
    }
    if (object.settings != null) {
      yield r'settings';
      yield serializers.serialize(
        object.settings,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.usageLimits != null) {
      yield r'usage_limits';
      yield serializers.serialize(
        object.usageLimits,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpsertAISettingsDto object, {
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
    required UpsertAISettingsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'feature_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.featureKey = valueDes;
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
        case r'provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provider = valueDes;
          break;
        case r'model':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.model = valueDes;
          break;
        case r'settings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.settings = valueDes;
          break;
        case r'usage_limits':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.usageLimits = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpsertAISettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpsertAISettingsDtoBuilder();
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
