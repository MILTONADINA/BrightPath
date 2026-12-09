//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_model_attempt_dto.g.dart';

/// LmsAssignmentModelAttemptDto
///
/// Properties:
/// * [text] - Plain text, no HTML.
/// * [link] - Absolute https URL, at most 2048 characters.
/// * [fileId] - Opaque BrightPath file id, never a URL.
/// * [intentId]
@BuiltValue()
abstract class LmsAssignmentModelAttemptDto
    implements
        Built<
          LmsAssignmentModelAttemptDto,
          LmsAssignmentModelAttemptDtoBuilder
        > {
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

  LmsAssignmentModelAttemptDto._();

  factory LmsAssignmentModelAttemptDto([
    void updates(LmsAssignmentModelAttemptDtoBuilder b),
  ]) = _$LmsAssignmentModelAttemptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentModelAttemptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentModelAttemptDto> get serializer =>
      _$LmsAssignmentModelAttemptDtoSerializer();
}

class _$LmsAssignmentModelAttemptDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentModelAttemptDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentModelAttemptDto,
    _$LmsAssignmentModelAttemptDto,
  ];

  @override
  final String wireName = r'LmsAssignmentModelAttemptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentModelAttemptDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentModelAttemptDto object, {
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
    required LmsAssignmentModelAttemptDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentModelAttemptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentModelAttemptDtoBuilder();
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
