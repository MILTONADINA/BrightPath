//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'submit_thesis_dto.g.dart';

/// SubmitThesisDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [contentDigest] - SHA-256 hex digest of the exact submitted bytes
@BuiltValue()
abstract class SubmitThesisDto
    implements Built<SubmitThesisDto, SubmitThesisDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// SHA-256 hex digest of the exact submitted bytes
  @BuiltValueField(wireName: r'content_digest')
  String get contentDigest;

  SubmitThesisDto._();

  factory SubmitThesisDto([void updates(SubmitThesisDtoBuilder b)]) =
      _$SubmitThesisDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubmitThesisDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubmitThesisDto> get serializer =>
      _$SubmitThesisDtoSerializer();
}

class _$SubmitThesisDtoSerializer
    implements PrimitiveSerializer<SubmitThesisDto> {
  @override
  final Iterable<Type> types = const [SubmitThesisDto, _$SubmitThesisDto];

  @override
  final String wireName = r'SubmitThesisDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubmitThesisDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'content_digest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SubmitThesisDto object, {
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
    required SubmitThesisDtoBuilder result,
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
        case r'content_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubmitThesisDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubmitThesisDtoBuilder();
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
