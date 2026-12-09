//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_offline_draft_intent_dto.g.dart';

/// ConductOfflineDraftIntentDto
///
/// Properties:
/// * [intentId] - Stable client intent id the draft will be submitted with
/// * [narrative] - Reporter narrative as written
/// * [occurredAt] - Instant the event occurred (ISO 8601)
/// * [reportedAt] - Instant the draft was written on the device (ISO 8601)
/// * [studentRef] - Learner the report names, when known
/// * [reporterContact] - Reporter contact the reporter chose to share
@BuiltValue()
abstract class ConductOfflineDraftIntentDto
    implements
        Built<
          ConductOfflineDraftIntentDto,
          ConductOfflineDraftIntentDtoBuilder
        > {
  /// Stable client intent id the draft will be submitted with
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Reporter narrative as written
  @BuiltValueField(wireName: r'narrative')
  String get narrative;

  /// Instant the event occurred (ISO 8601)
  @BuiltValueField(wireName: r'occurredAt')
  String get occurredAt;

  /// Instant the draft was written on the device (ISO 8601)
  @BuiltValueField(wireName: r'reportedAt')
  String get reportedAt;

  /// Learner the report names, when known
  @BuiltValueField(wireName: r'studentRef')
  String? get studentRef;

  /// Reporter contact the reporter chose to share
  @BuiltValueField(wireName: r'reporterContact')
  String? get reporterContact;

  ConductOfflineDraftIntentDto._();

  factory ConductOfflineDraftIntentDto([
    void updates(ConductOfflineDraftIntentDtoBuilder b),
  ]) = _$ConductOfflineDraftIntentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductOfflineDraftIntentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductOfflineDraftIntentDto> get serializer =>
      _$ConductOfflineDraftIntentDtoSerializer();
}

class _$ConductOfflineDraftIntentDtoSerializer
    implements PrimitiveSerializer<ConductOfflineDraftIntentDto> {
  @override
  final Iterable<Type> types = const [
    ConductOfflineDraftIntentDto,
    _$ConductOfflineDraftIntentDto,
  ];

  @override
  final String wireName = r'ConductOfflineDraftIntentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductOfflineDraftIntentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'narrative';
    yield serializers.serialize(
      object.narrative,
      specifiedType: const FullType(String),
    );
    yield r'occurredAt';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(String),
    );
    yield r'reportedAt';
    yield serializers.serialize(
      object.reportedAt,
      specifiedType: const FullType(String),
    );
    if (object.studentRef != null) {
      yield r'studentRef';
      yield serializers.serialize(
        object.studentRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.reporterContact != null) {
      yield r'reporterContact';
      yield serializers.serialize(
        object.reporterContact,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductOfflineDraftIntentDto object, {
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
    required ConductOfflineDraftIntentDtoBuilder result,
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
        case r'narrative':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.narrative = valueDes;
          break;
        case r'occurredAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.occurredAt = valueDes;
          break;
        case r'reportedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reportedAt = valueDes;
          break;
        case r'studentRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentRef = valueDes;
          break;
        case r'reporterContact':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reporterContact = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductOfflineDraftIntentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductOfflineDraftIntentDtoBuilder();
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
