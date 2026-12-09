//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_recording_consent_dto.g.dart';

/// LmsVideoRecordingConsentDto
///
/// Properties:
/// * [intentId] - Client intent id for this transition; a replay of the same intent returns the original result.
/// * [lawfulBasisRef] - Lawful purpose or consent evidence ref
/// * [noticeRef] - Visible participant-notice record ref
/// * [minorProtectionRef] - Minor-protection approval ref
/// * [retentionRef] - Retention approval ref
/// * [captionRef] - Caption or transcript provision ref
/// * [providerControlsRef] - Provider recording-controls evidence ref
/// * [emergencyStopRef] - Emergency-stop runbook/control evidence ref
@BuiltValue()
abstract class LmsVideoRecordingConsentDto
    implements
        Built<LmsVideoRecordingConsentDto, LmsVideoRecordingConsentDtoBuilder> {
  /// Client intent id for this transition; a replay of the same intent returns the original result.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Lawful purpose or consent evidence ref
  @BuiltValueField(wireName: r'lawful_basis_ref')
  String get lawfulBasisRef;

  /// Visible participant-notice record ref
  @BuiltValueField(wireName: r'notice_ref')
  String get noticeRef;

  /// Minor-protection approval ref
  @BuiltValueField(wireName: r'minor_protection_ref')
  String? get minorProtectionRef;

  /// Retention approval ref
  @BuiltValueField(wireName: r'retention_ref')
  String? get retentionRef;

  /// Caption or transcript provision ref
  @BuiltValueField(wireName: r'caption_ref')
  String? get captionRef;

  /// Provider recording-controls evidence ref
  @BuiltValueField(wireName: r'provider_controls_ref')
  String? get providerControlsRef;

  /// Emergency-stop runbook/control evidence ref
  @BuiltValueField(wireName: r'emergency_stop_ref')
  String? get emergencyStopRef;

  LmsVideoRecordingConsentDto._();

  factory LmsVideoRecordingConsentDto([
    void updates(LmsVideoRecordingConsentDtoBuilder b),
  ]) = _$LmsVideoRecordingConsentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoRecordingConsentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoRecordingConsentDto> get serializer =>
      _$LmsVideoRecordingConsentDtoSerializer();
}

class _$LmsVideoRecordingConsentDtoSerializer
    implements PrimitiveSerializer<LmsVideoRecordingConsentDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoRecordingConsentDto,
    _$LmsVideoRecordingConsentDto,
  ];

  @override
  final String wireName = r'LmsVideoRecordingConsentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoRecordingConsentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'lawful_basis_ref';
    yield serializers.serialize(
      object.lawfulBasisRef,
      specifiedType: const FullType(String),
    );
    yield r'notice_ref';
    yield serializers.serialize(
      object.noticeRef,
      specifiedType: const FullType(String),
    );
    if (object.minorProtectionRef != null) {
      yield r'minor_protection_ref';
      yield serializers.serialize(
        object.minorProtectionRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.retentionRef != null) {
      yield r'retention_ref';
      yield serializers.serialize(
        object.retentionRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.captionRef != null) {
      yield r'caption_ref';
      yield serializers.serialize(
        object.captionRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.providerControlsRef != null) {
      yield r'provider_controls_ref';
      yield serializers.serialize(
        object.providerControlsRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.emergencyStopRef != null) {
      yield r'emergency_stop_ref';
      yield serializers.serialize(
        object.emergencyStopRef,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoRecordingConsentDto object, {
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
    required LmsVideoRecordingConsentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'lawful_basis_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lawfulBasisRef = valueDes;
          break;
        case r'notice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeRef = valueDes;
          break;
        case r'minor_protection_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.minorProtectionRef = valueDes;
          break;
        case r'retention_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.retentionRef = valueDes;
          break;
        case r'caption_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.captionRef = valueDes;
          break;
        case r'provider_controls_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.providerControlsRef = valueDes;
          break;
        case r'emergency_stop_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.emergencyStopRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoRecordingConsentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoRecordingConsentDtoBuilder();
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
