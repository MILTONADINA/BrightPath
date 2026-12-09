//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_recording_emergency_stop_dto.g.dart';

/// LmsVideoRecordingEmergencyStopDto
///
/// Properties:
/// * [intentId] - Client intent id for this transition; a replay of the same intent returns the original result.
/// * [reason] - Why the recording was stopped. Stored on the emergency-stop record only; never logged or returned.
@BuiltValue()
abstract class LmsVideoRecordingEmergencyStopDto
    implements
        Built<
          LmsVideoRecordingEmergencyStopDto,
          LmsVideoRecordingEmergencyStopDtoBuilder
        > {
  /// Client intent id for this transition; a replay of the same intent returns the original result.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Why the recording was stopped. Stored on the emergency-stop record only; never logged or returned.
  @BuiltValueField(wireName: r'reason')
  String get reason;

  LmsVideoRecordingEmergencyStopDto._();

  factory LmsVideoRecordingEmergencyStopDto([
    void updates(LmsVideoRecordingEmergencyStopDtoBuilder b),
  ]) = _$LmsVideoRecordingEmergencyStopDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoRecordingEmergencyStopDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoRecordingEmergencyStopDto> get serializer =>
      _$LmsVideoRecordingEmergencyStopDtoSerializer();
}

class _$LmsVideoRecordingEmergencyStopDtoSerializer
    implements PrimitiveSerializer<LmsVideoRecordingEmergencyStopDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoRecordingEmergencyStopDto,
    _$LmsVideoRecordingEmergencyStopDto,
  ];

  @override
  final String wireName = r'LmsVideoRecordingEmergencyStopDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoRecordingEmergencyStopDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoRecordingEmergencyStopDto object, {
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
    required LmsVideoRecordingEmergencyStopDtoBuilder result,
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoRecordingEmergencyStopDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoRecordingEmergencyStopDtoBuilder();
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
