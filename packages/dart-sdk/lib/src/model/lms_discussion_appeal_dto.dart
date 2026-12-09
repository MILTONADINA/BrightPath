//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_appeal_dto.g.dart';

/// LmsDiscussionAppealDto
///
/// Properties:
/// * [intentId] - Durable intent id; a repeat returns the recorded result.
/// * [baseVersion] - The object version the caller acted on.
/// * [reason] - Reason (minimum evidence).
/// * [evidenceRef] - Opaque reference to supporting evidence.
@BuiltValue()
abstract class LmsDiscussionAppealDto
    implements Built<LmsDiscussionAppealDto, LmsDiscussionAppealDtoBuilder> {
  /// Durable intent id; a repeat returns the recorded result.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The object version the caller acted on.
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Reason (minimum evidence).
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Opaque reference to supporting evidence.
  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  LmsDiscussionAppealDto._();

  factory LmsDiscussionAppealDto([
    void updates(LmsDiscussionAppealDtoBuilder b),
  ]) = _$LmsDiscussionAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionAppealDto> get serializer =>
      _$LmsDiscussionAppealDtoSerializer();
}

class _$LmsDiscussionAppealDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionAppealDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionAppealDto,
    _$LmsDiscussionAppealDto,
  ];

  @override
  final String wireName = r'LmsDiscussionAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionAppealDto object, {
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
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionAppealDto object, {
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
    required LmsDiscussionAppealDtoBuilder result,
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionAppealDtoBuilder();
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
