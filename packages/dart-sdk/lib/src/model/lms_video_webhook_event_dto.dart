//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_webhook_event_dto.g.dart';

/// LmsVideoWebhookEventDto
///
/// Properties:
/// * [eventId] - Provider event id. Idempotency key: a replay of a recorded id has no new effect.
/// * [eventType]
/// * [providerSessionRef] - Opaque provider-side session (room) identity.
/// * [lessonRef] - The lesson the provider claims this session belongs to (echoed room metadata). Must match the reconciled session or the callback is rejected.
/// * [participantRef] - Opaque participant key BrightPath gave the provider with the personal join handoff (lms-video-join participantKey). Never a name, email or device id.
/// * [occurredAt] - Provider instant of the join or leave (ISO-8601).
@BuiltValue()
abstract class LmsVideoWebhookEventDto
    implements Built<LmsVideoWebhookEventDto, LmsVideoWebhookEventDtoBuilder> {
  /// Provider event id. Idempotency key: a replay of a recorded id has no new effect.
  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'event_type')
  LmsVideoWebhookEventDtoEventTypeEnum get eventType;
  // enum eventTypeEnum {  participant.joined,  participant.left,  };

  /// Opaque provider-side session (room) identity.
  @BuiltValueField(wireName: r'provider_session_ref')
  String get providerSessionRef;

  /// The lesson the provider claims this session belongs to (echoed room metadata). Must match the reconciled session or the callback is rejected.
  @BuiltValueField(wireName: r'lesson_ref')
  String get lessonRef;

  /// Opaque participant key BrightPath gave the provider with the personal join handoff (lms-video-join participantKey). Never a name, email or device id.
  @BuiltValueField(wireName: r'participant_ref')
  String get participantRef;

  /// Provider instant of the join or leave (ISO-8601).
  @BuiltValueField(wireName: r'occurred_at')
  DateTime get occurredAt;

  LmsVideoWebhookEventDto._();

  factory LmsVideoWebhookEventDto([
    void updates(LmsVideoWebhookEventDtoBuilder b),
  ]) = _$LmsVideoWebhookEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoWebhookEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoWebhookEventDto> get serializer =>
      _$LmsVideoWebhookEventDtoSerializer();
}

class _$LmsVideoWebhookEventDtoSerializer
    implements PrimitiveSerializer<LmsVideoWebhookEventDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoWebhookEventDto,
    _$LmsVideoWebhookEventDto,
  ];

  @override
  final String wireName = r'LmsVideoWebhookEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoWebhookEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'event_type';
    yield serializers.serialize(
      object.eventType,
      specifiedType: const FullType(LmsVideoWebhookEventDtoEventTypeEnum),
    );
    yield r'provider_session_ref';
    yield serializers.serialize(
      object.providerSessionRef,
      specifiedType: const FullType(String),
    );
    yield r'lesson_ref';
    yield serializers.serialize(
      object.lessonRef,
      specifiedType: const FullType(String),
    );
    yield r'participant_ref';
    yield serializers.serialize(
      object.participantRef,
      specifiedType: const FullType(String),
    );
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoWebhookEventDto object, {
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
    required LmsVideoWebhookEventDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventId = valueDes;
          break;
        case r'event_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsVideoWebhookEventDtoEventTypeEnum,
                    ),
                  )
                  as LmsVideoWebhookEventDtoEventTypeEnum;
          result.eventType = valueDes;
          break;
        case r'provider_session_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.providerSessionRef = valueDes;
          break;
        case r'lesson_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lessonRef = valueDes;
          break;
        case r'participant_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.participantRef = valueDes;
          break;
        case r'occurred_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.occurredAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoWebhookEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoWebhookEventDtoBuilder();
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

class LmsVideoWebhookEventDtoEventTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'participant.joined')
  static const LmsVideoWebhookEventDtoEventTypeEnum participantPeriodJoined =
      _$lmsVideoWebhookEventDtoEventTypeEnum_participantPeriodJoined;
  @BuiltValueEnumConst(wireName: r'participant.left')
  static const LmsVideoWebhookEventDtoEventTypeEnum participantPeriodLeft =
      _$lmsVideoWebhookEventDtoEventTypeEnum_participantPeriodLeft;

  static Serializer<LmsVideoWebhookEventDtoEventTypeEnum> get serializer =>
      _$lmsVideoWebhookEventDtoEventTypeEnumSerializer;

  const LmsVideoWebhookEventDtoEventTypeEnum._(String name) : super(name);

  static BuiltSet<LmsVideoWebhookEventDtoEventTypeEnum> get values =>
      _$lmsVideoWebhookEventDtoEventTypeEnumValues;
  static LmsVideoWebhookEventDtoEventTypeEnum valueOf(String name) =>
      _$lmsVideoWebhookEventDtoEventTypeEnumValueOf(name);
}
