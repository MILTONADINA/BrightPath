//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_escalate_dto.g.dart';

/// LmsDiscussionEscalateDto
///
/// Properties:
/// * [intentId] - Durable intent id; a repeat returns the recorded result.
/// * [baseVersion] - The object version the caller acted on.
/// * [reason] - Reason (minimum evidence).
/// * [evidenceRef] - Opaque reference to supporting evidence.
/// * [safeguardingNote] - Stored only in the sealed safeguarding partition.
@BuiltValue()
abstract class LmsDiscussionEscalateDto
    implements
        Built<LmsDiscussionEscalateDto, LmsDiscussionEscalateDtoBuilder> {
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

  /// Stored only in the sealed safeguarding partition.
  @BuiltValueField(wireName: r'safeguarding_note')
  String get safeguardingNote;

  LmsDiscussionEscalateDto._();

  factory LmsDiscussionEscalateDto([
    void updates(LmsDiscussionEscalateDtoBuilder b),
  ]) = _$LmsDiscussionEscalateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionEscalateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionEscalateDto> get serializer =>
      _$LmsDiscussionEscalateDtoSerializer();
}

class _$LmsDiscussionEscalateDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionEscalateDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionEscalateDto,
    _$LmsDiscussionEscalateDto,
  ];

  @override
  final String wireName = r'LmsDiscussionEscalateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionEscalateDto object, {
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
    yield r'safeguarding_note';
    yield serializers.serialize(
      object.safeguardingNote,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionEscalateDto object, {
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
    required LmsDiscussionEscalateDtoBuilder result,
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
        case r'safeguarding_note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.safeguardingNote = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionEscalateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionEscalateDtoBuilder();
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
