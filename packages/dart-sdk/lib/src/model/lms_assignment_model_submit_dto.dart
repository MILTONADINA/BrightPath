//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_model_submit_dto.g.dart';

/// LmsAssignmentModelSubmitDto
///
/// Properties:
/// * [text] - Plain text, no HTML.
/// * [link] - Absolute https URL, at most 2048 characters.
/// * [fileId] - Opaque BrightPath file id, never a URL.
/// * [intentId]
/// * [attemptId] - A draft attempt to submit; omitted to open a new attempt.
/// * [clientCapturedAt] - When the work was captured on the device. Retained beside, never instead of, the server receipt time.
@BuiltValue()
abstract class LmsAssignmentModelSubmitDto
    implements
        Built<LmsAssignmentModelSubmitDto, LmsAssignmentModelSubmitDtoBuilder> {
  /// Plain text, no HTML.
  @BuiltValueField(wireName: r'text')
  JsonObject? get text;

  /// Absolute https URL, at most 2048 characters.
  @BuiltValueField(wireName: r'link')
  JsonObject? get link;

  /// Opaque BrightPath file id, never a URL.
  @BuiltValueField(wireName: r'file_id')
  JsonObject? get fileId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// A draft attempt to submit; omitted to open a new attempt.
  @BuiltValueField(wireName: r'attempt_id')
  String? get attemptId;

  /// When the work was captured on the device. Retained beside, never instead of, the server receipt time.
  @BuiltValueField(wireName: r'client_captured_at')
  JsonObject? get clientCapturedAt;

  LmsAssignmentModelSubmitDto._();

  factory LmsAssignmentModelSubmitDto([
    void updates(LmsAssignmentModelSubmitDtoBuilder b),
  ]) = _$LmsAssignmentModelSubmitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentModelSubmitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentModelSubmitDto> get serializer =>
      _$LmsAssignmentModelSubmitDtoSerializer();
}

class _$LmsAssignmentModelSubmitDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentModelSubmitDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentModelSubmitDto,
    _$LmsAssignmentModelSubmitDto,
  ];

  @override
  final String wireName = r'LmsAssignmentModelSubmitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentModelSubmitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.text != null) {
      yield r'text';
      yield serializers.serialize(
        object.text,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.link != null) {
      yield r'link';
      yield serializers.serialize(
        object.link,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.fileId != null) {
      yield r'file_id';
      yield serializers.serialize(
        object.fileId,
        specifiedType: const FullType(JsonObject),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.attemptId != null) {
      yield r'attempt_id';
      yield serializers.serialize(
        object.attemptId,
        specifiedType: const FullType(String),
      );
    }
    if (object.clientCapturedAt != null) {
      yield r'client_captured_at';
      yield serializers.serialize(
        object.clientCapturedAt,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentModelSubmitDto object, {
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
    required LmsAssignmentModelSubmitDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.text = valueDes;
          break;
        case r'link':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.link = valueDes;
          break;
        case r'file_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.fileId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'attempt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attemptId = valueDes;
          break;
        case r'client_captured_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.clientCapturedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentModelSubmitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentModelSubmitDtoBuilder();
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
