//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_video_recording_consent_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_recording_state_response_dto.g.dart';

/// LmsVideoRecordingStateResponseDto
///
/// Properties:
/// * [lessonId]
/// * [recordingId]
/// * [state]
/// * [noticeActive] - True while recording is active: every participant surface must show the persistent recording notice.
/// * [quarantined] - True when accepted bytes are held in quarantine (they stay there until the publication flow releases them).
/// * [consent]
@BuiltValue()
abstract class LmsVideoRecordingStateResponseDto
    implements
        Built<
          LmsVideoRecordingStateResponseDto,
          LmsVideoRecordingStateResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'lesson_id')
  String get lessonId;

  @BuiltValueField(wireName: r'recording_id')
  String? get recordingId;

  @BuiltValueField(wireName: r'state')
  LmsVideoRecordingStateResponseDtoStateEnum get state;
  // enum stateEnum {  off,  recording,  stopped,  emergency_stopped,  quarantined,  released,  };

  /// True while recording is active: every participant surface must show the persistent recording notice.
  @BuiltValueField(wireName: r'notice_active')
  bool get noticeActive;

  /// True when accepted bytes are held in quarantine (they stay there until the publication flow releases them).
  @BuiltValueField(wireName: r'quarantined')
  bool get quarantined;

  @BuiltValueField(wireName: r'consent')
  LmsVideoRecordingConsentViewDto get consent;

  LmsVideoRecordingStateResponseDto._();

  factory LmsVideoRecordingStateResponseDto([
    void updates(LmsVideoRecordingStateResponseDtoBuilder b),
  ]) = _$LmsVideoRecordingStateResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoRecordingStateResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoRecordingStateResponseDto> get serializer =>
      _$LmsVideoRecordingStateResponseDtoSerializer();
}

class _$LmsVideoRecordingStateResponseDtoSerializer
    implements PrimitiveSerializer<LmsVideoRecordingStateResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoRecordingStateResponseDto,
    _$LmsVideoRecordingStateResponseDto,
  ];

  @override
  final String wireName = r'LmsVideoRecordingStateResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoRecordingStateResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'lesson_id';
    yield serializers.serialize(
      object.lessonId,
      specifiedType: const FullType(String),
    );
    yield r'recording_id';
    yield object.recordingId == null
        ? null
        : serializers.serialize(
            object.recordingId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LmsVideoRecordingStateResponseDtoStateEnum),
    );
    yield r'notice_active';
    yield serializers.serialize(
      object.noticeActive,
      specifiedType: const FullType(bool),
    );
    yield r'quarantined';
    yield serializers.serialize(
      object.quarantined,
      specifiedType: const FullType(bool),
    );
    yield r'consent';
    yield serializers.serialize(
      object.consent,
      specifiedType: const FullType(LmsVideoRecordingConsentViewDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoRecordingStateResponseDto object, {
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
    required LmsVideoRecordingStateResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'lesson_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lessonId = valueDes;
          break;
        case r'recording_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.recordingId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsVideoRecordingStateResponseDtoStateEnum,
                    ),
                  )
                  as LmsVideoRecordingStateResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'notice_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.noticeActive = valueDes;
          break;
        case r'quarantined':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.quarantined = valueDes;
          break;
        case r'consent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsVideoRecordingConsentViewDto,
                    ),
                  )
                  as LmsVideoRecordingConsentViewDto;
          result.consent.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoRecordingStateResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoRecordingStateResponseDtoBuilder();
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

class LmsVideoRecordingStateResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'off')
  static const LmsVideoRecordingStateResponseDtoStateEnum off =
      _$lmsVideoRecordingStateResponseDtoStateEnum_off;
  @BuiltValueEnumConst(wireName: r'recording')
  static const LmsVideoRecordingStateResponseDtoStateEnum recording =
      _$lmsVideoRecordingStateResponseDtoStateEnum_recording;
  @BuiltValueEnumConst(wireName: r'stopped')
  static const LmsVideoRecordingStateResponseDtoStateEnum stopped =
      _$lmsVideoRecordingStateResponseDtoStateEnum_stopped;
  @BuiltValueEnumConst(wireName: r'emergency_stopped')
  static const LmsVideoRecordingStateResponseDtoStateEnum emergencyStopped =
      _$lmsVideoRecordingStateResponseDtoStateEnum_emergencyStopped;
  @BuiltValueEnumConst(wireName: r'quarantined')
  static const LmsVideoRecordingStateResponseDtoStateEnum quarantined =
      _$lmsVideoRecordingStateResponseDtoStateEnum_quarantined;
  @BuiltValueEnumConst(wireName: r'released')
  static const LmsVideoRecordingStateResponseDtoStateEnum released =
      _$lmsVideoRecordingStateResponseDtoStateEnum_released;

  static Serializer<LmsVideoRecordingStateResponseDtoStateEnum>
  get serializer => _$lmsVideoRecordingStateResponseDtoStateEnumSerializer;

  const LmsVideoRecordingStateResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<LmsVideoRecordingStateResponseDtoStateEnum> get values =>
      _$lmsVideoRecordingStateResponseDtoStateEnumValues;
  static LmsVideoRecordingStateResponseDtoStateEnum valueOf(String name) =>
      _$lmsVideoRecordingStateResponseDtoStateEnumValueOf(name);
}
