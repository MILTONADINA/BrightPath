//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'resubmit_correction_dto.g.dart';

/// ResubmitCorrectionDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [baseVersion] - The examined version this correction is made against
/// * [contentDigest] - SHA-256 hex digest of the corrected bytes
@BuiltValue()
abstract class ResubmitCorrectionDto
    implements Built<ResubmitCorrectionDto, ResubmitCorrectionDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The examined version this correction is made against
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// SHA-256 hex digest of the corrected bytes
  @BuiltValueField(wireName: r'content_digest')
  String get contentDigest;

  ResubmitCorrectionDto._();

  factory ResubmitCorrectionDto([
    void updates(ResubmitCorrectionDtoBuilder b),
  ]) = _$ResubmitCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResubmitCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResubmitCorrectionDto> get serializer =>
      _$ResubmitCorrectionDtoSerializer();
}

class _$ResubmitCorrectionDtoSerializer
    implements PrimitiveSerializer<ResubmitCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    ResubmitCorrectionDto,
    _$ResubmitCorrectionDto,
  ];

  @override
  final String wireName = r'ResubmitCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResubmitCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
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
    ResubmitCorrectionDto object, {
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
    required ResubmitCorrectionDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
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
  ResubmitCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResubmitCorrectionDtoBuilder();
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
