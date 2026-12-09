//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_recording_intent_dto.g.dart';

/// LmsVideoRecordingIntentDto
///
/// Properties:
/// * [intentId] - Client intent id for this transition; a replay of the same intent returns the original result.
@BuiltValue()
abstract class LmsVideoRecordingIntentDto
    implements
        Built<LmsVideoRecordingIntentDto, LmsVideoRecordingIntentDtoBuilder> {
  /// Client intent id for this transition; a replay of the same intent returns the original result.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LmsVideoRecordingIntentDto._();

  factory LmsVideoRecordingIntentDto([
    void updates(LmsVideoRecordingIntentDtoBuilder b),
  ]) = _$LmsVideoRecordingIntentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoRecordingIntentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoRecordingIntentDto> get serializer =>
      _$LmsVideoRecordingIntentDtoSerializer();
}

class _$LmsVideoRecordingIntentDtoSerializer
    implements PrimitiveSerializer<LmsVideoRecordingIntentDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoRecordingIntentDto,
    _$LmsVideoRecordingIntentDto,
  ];

  @override
  final String wireName = r'LmsVideoRecordingIntentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoRecordingIntentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoRecordingIntentDto object, {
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
    required LmsVideoRecordingIntentDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoRecordingIntentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoRecordingIntentDtoBuilder();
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
