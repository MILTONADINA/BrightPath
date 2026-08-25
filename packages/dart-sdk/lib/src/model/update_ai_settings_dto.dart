//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_ai_settings_dto.g.dart';

/// UpdateAiSettingsDto
///
/// Properties:
/// * [templatesEnabled] - Whether AI message templates are enabled
/// * [messageSuggestionsEnabled] - Whether AI message suggestions are enabled
/// * [homeworkGenerationEnabled] - Whether AI homework generation is enabled
/// * [translationEnabled] - Whether AI translation is enabled
/// * [dailyLimit] - Daily AI invocation limit
@BuiltValue()
abstract class UpdateAiSettingsDto
    implements Built<UpdateAiSettingsDto, UpdateAiSettingsDtoBuilder> {
  /// Whether AI message templates are enabled
  @BuiltValueField(wireName: r'templates_enabled')
  bool? get templatesEnabled;

  /// Whether AI message suggestions are enabled
  @BuiltValueField(wireName: r'message_suggestions_enabled')
  bool? get messageSuggestionsEnabled;

  /// Whether AI homework generation is enabled
  @BuiltValueField(wireName: r'homework_generation_enabled')
  bool? get homeworkGenerationEnabled;

  /// Whether AI translation is enabled
  @BuiltValueField(wireName: r'translation_enabled')
  bool? get translationEnabled;

  /// Daily AI invocation limit
  @BuiltValueField(wireName: r'daily_limit')
  num? get dailyLimit;

  UpdateAiSettingsDto._();

  factory UpdateAiSettingsDto([void updates(UpdateAiSettingsDtoBuilder b)]) =
      _$UpdateAiSettingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateAiSettingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateAiSettingsDto> get serializer =>
      _$UpdateAiSettingsDtoSerializer();
}

class _$UpdateAiSettingsDtoSerializer
    implements PrimitiveSerializer<UpdateAiSettingsDto> {
  @override
  final Iterable<Type> types = const [
    UpdateAiSettingsDto,
    _$UpdateAiSettingsDto,
  ];

  @override
  final String wireName = r'UpdateAiSettingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateAiSettingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.templatesEnabled != null) {
      yield r'templates_enabled';
      yield serializers.serialize(
        object.templatesEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.messageSuggestionsEnabled != null) {
      yield r'message_suggestions_enabled';
      yield serializers.serialize(
        object.messageSuggestionsEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.homeworkGenerationEnabled != null) {
      yield r'homework_generation_enabled';
      yield serializers.serialize(
        object.homeworkGenerationEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.translationEnabled != null) {
      yield r'translation_enabled';
      yield serializers.serialize(
        object.translationEnabled,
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
    UpdateAiSettingsDto object, {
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
    required UpdateAiSettingsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'templates_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.templatesEnabled = valueDes;
          break;
        case r'message_suggestions_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.messageSuggestionsEnabled = valueDes;
          break;
        case r'homework_generation_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.homeworkGenerationEnabled = valueDes;
          break;
        case r'translation_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.translationEnabled = valueDes;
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
  UpdateAiSettingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateAiSettingsDtoBuilder();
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
