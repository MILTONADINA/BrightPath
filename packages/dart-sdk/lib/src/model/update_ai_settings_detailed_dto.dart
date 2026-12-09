//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_ai_settings_detailed_dto.g.dart';

/// UpdateAISettingsDetailedDto
///
/// Properties:
/// * [summariesEnabled] - AI summaries feature enabled
/// * [templatesEnabled] - AI templates feature enabled
/// * [heuristicsEnabled] - AI heuristics feature enabled
/// * [ocrEnabled] - OCR feature enabled
/// * [speechEnabled] - Speech (TTS/STT) feature enabled
/// * [studyAidsEnabled] - Study-aids feature enabled
/// * [studentPrivacyMode] - Student privacy mode enabled
/// * [defaultTtsLanguage] - Default text-to-speech language code
/// * [defaultSttLanguage] - Default speech-to-text language code
@BuiltValue()
abstract class UpdateAISettingsDetailedDto
    implements
        Built<UpdateAISettingsDetailedDto, UpdateAISettingsDetailedDtoBuilder> {
  /// AI summaries feature enabled
  @BuiltValueField(wireName: r'summaries_enabled')
  bool? get summariesEnabled;

  /// AI templates feature enabled
  @BuiltValueField(wireName: r'templates_enabled')
  bool? get templatesEnabled;

  /// AI heuristics feature enabled
  @BuiltValueField(wireName: r'heuristics_enabled')
  bool? get heuristicsEnabled;

  /// OCR feature enabled
  @BuiltValueField(wireName: r'ocr_enabled')
  bool? get ocrEnabled;

  /// Speech (TTS/STT) feature enabled
  @BuiltValueField(wireName: r'speech_enabled')
  bool? get speechEnabled;

  /// Study-aids feature enabled
  @BuiltValueField(wireName: r'study_aids_enabled')
  bool? get studyAidsEnabled;

  /// Student privacy mode enabled
  @BuiltValueField(wireName: r'student_privacy_mode')
  bool? get studentPrivacyMode;

  /// Default text-to-speech language code
  @BuiltValueField(wireName: r'default_tts_language')
  String? get defaultTtsLanguage;

  /// Default speech-to-text language code
  @BuiltValueField(wireName: r'default_stt_language')
  String? get defaultSttLanguage;

  UpdateAISettingsDetailedDto._();

  factory UpdateAISettingsDetailedDto([
    void updates(UpdateAISettingsDetailedDtoBuilder b),
  ]) = _$UpdateAISettingsDetailedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateAISettingsDetailedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateAISettingsDetailedDto> get serializer =>
      _$UpdateAISettingsDetailedDtoSerializer();
}

class _$UpdateAISettingsDetailedDtoSerializer
    implements PrimitiveSerializer<UpdateAISettingsDetailedDto> {
  @override
  final Iterable<Type> types = const [
    UpdateAISettingsDetailedDto,
    _$UpdateAISettingsDetailedDto,
  ];

  @override
  final String wireName = r'UpdateAISettingsDetailedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateAISettingsDetailedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.summariesEnabled != null) {
      yield r'summaries_enabled';
      yield serializers.serialize(
        object.summariesEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.templatesEnabled != null) {
      yield r'templates_enabled';
      yield serializers.serialize(
        object.templatesEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.heuristicsEnabled != null) {
      yield r'heuristics_enabled';
      yield serializers.serialize(
        object.heuristicsEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.ocrEnabled != null) {
      yield r'ocr_enabled';
      yield serializers.serialize(
        object.ocrEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.speechEnabled != null) {
      yield r'speech_enabled';
      yield serializers.serialize(
        object.speechEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.studyAidsEnabled != null) {
      yield r'study_aids_enabled';
      yield serializers.serialize(
        object.studyAidsEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.studentPrivacyMode != null) {
      yield r'student_privacy_mode';
      yield serializers.serialize(
        object.studentPrivacyMode,
        specifiedType: const FullType(bool),
      );
    }
    if (object.defaultTtsLanguage != null) {
      yield r'default_tts_language';
      yield serializers.serialize(
        object.defaultTtsLanguage,
        specifiedType: const FullType(String),
      );
    }
    if (object.defaultSttLanguage != null) {
      yield r'default_stt_language';
      yield serializers.serialize(
        object.defaultSttLanguage,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateAISettingsDetailedDto object, {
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
    required UpdateAISettingsDetailedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'summaries_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.summariesEnabled = valueDes;
          break;
        case r'templates_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.templatesEnabled = valueDes;
          break;
        case r'heuristics_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.heuristicsEnabled = valueDes;
          break;
        case r'ocr_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.ocrEnabled = valueDes;
          break;
        case r'speech_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.speechEnabled = valueDes;
          break;
        case r'study_aids_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.studyAidsEnabled = valueDes;
          break;
        case r'student_privacy_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.studentPrivacyMode = valueDes;
          break;
        case r'default_tts_language':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.defaultTtsLanguage = valueDes;
          break;
        case r'default_stt_language':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.defaultSttLanguage = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateAISettingsDetailedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateAISettingsDetailedDtoBuilder();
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
