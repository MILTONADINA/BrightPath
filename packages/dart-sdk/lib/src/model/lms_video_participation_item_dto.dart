//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_participation_item_dto.g.dart';

/// LmsVideoParticipationItemDto
///
/// Properties:
/// * [id]
/// * [participantUserId] - The participant the join grant was issued to (resolved server-side).
/// * [eventKind]
/// * [occurredAt]
/// * [correlationState] - participant_not_in_roster: the participant had left the lesson audience when the signal was reconciled. A label only; it never marks attendance.
@BuiltValue()
abstract class LmsVideoParticipationItemDto
    implements
        Built<
          LmsVideoParticipationItemDto,
          LmsVideoParticipationItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// The participant the join grant was issued to (resolved server-side).
  @BuiltValueField(wireName: r'participant_user_id')
  String get participantUserId;

  @BuiltValueField(wireName: r'event_kind')
  LmsVideoParticipationItemDtoEventKindEnum get eventKind;
  // enum eventKindEnum {  join,  leave,  };

  @BuiltValueField(wireName: r'occurred_at')
  DateTime get occurredAt;

  /// participant_not_in_roster: the participant had left the lesson audience when the signal was reconciled. A label only; it never marks attendance.
  @BuiltValueField(wireName: r'correlation_state')
  LmsVideoParticipationItemDtoCorrelationStateEnum get correlationState;
  // enum correlationStateEnum {  accepted,  participant_not_in_roster,  };

  LmsVideoParticipationItemDto._();

  factory LmsVideoParticipationItemDto([
    void updates(LmsVideoParticipationItemDtoBuilder b),
  ]) = _$LmsVideoParticipationItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoParticipationItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoParticipationItemDto> get serializer =>
      _$LmsVideoParticipationItemDtoSerializer();
}

class _$LmsVideoParticipationItemDtoSerializer
    implements PrimitiveSerializer<LmsVideoParticipationItemDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoParticipationItemDto,
    _$LmsVideoParticipationItemDto,
  ];

  @override
  final String wireName = r'LmsVideoParticipationItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoParticipationItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'participant_user_id';
    yield serializers.serialize(
      object.participantUserId,
      specifiedType: const FullType(String),
    );
    yield r'event_kind';
    yield serializers.serialize(
      object.eventKind,
      specifiedType: const FullType(LmsVideoParticipationItemDtoEventKindEnum),
    );
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'correlation_state';
    yield serializers.serialize(
      object.correlationState,
      specifiedType: const FullType(
        LmsVideoParticipationItemDtoCorrelationStateEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoParticipationItemDto object, {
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
    required LmsVideoParticipationItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'participant_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.participantUserId = valueDes;
          break;
        case r'event_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsVideoParticipationItemDtoEventKindEnum,
                    ),
                  )
                  as LmsVideoParticipationItemDtoEventKindEnum;
          result.eventKind = valueDes;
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
        case r'correlation_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsVideoParticipationItemDtoCorrelationStateEnum,
                    ),
                  )
                  as LmsVideoParticipationItemDtoCorrelationStateEnum;
          result.correlationState = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoParticipationItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoParticipationItemDtoBuilder();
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

class LmsVideoParticipationItemDtoEventKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'join')
  static const LmsVideoParticipationItemDtoEventKindEnum join =
      _$lmsVideoParticipationItemDtoEventKindEnum_join;
  @BuiltValueEnumConst(wireName: r'leave')
  static const LmsVideoParticipationItemDtoEventKindEnum leave =
      _$lmsVideoParticipationItemDtoEventKindEnum_leave;

  static Serializer<LmsVideoParticipationItemDtoEventKindEnum> get serializer =>
      _$lmsVideoParticipationItemDtoEventKindEnumSerializer;

  const LmsVideoParticipationItemDtoEventKindEnum._(String name) : super(name);

  static BuiltSet<LmsVideoParticipationItemDtoEventKindEnum> get values =>
      _$lmsVideoParticipationItemDtoEventKindEnumValues;
  static LmsVideoParticipationItemDtoEventKindEnum valueOf(String name) =>
      _$lmsVideoParticipationItemDtoEventKindEnumValueOf(name);
}

class LmsVideoParticipationItemDtoCorrelationStateEnum extends EnumClass {
  /// participant_not_in_roster: the participant had left the lesson audience when the signal was reconciled. A label only; it never marks attendance.
  @BuiltValueEnumConst(wireName: r'accepted')
  static const LmsVideoParticipationItemDtoCorrelationStateEnum accepted =
      _$lmsVideoParticipationItemDtoCorrelationStateEnum_accepted;

  /// participant_not_in_roster: the participant had left the lesson audience when the signal was reconciled. A label only; it never marks attendance.
  @BuiltValueEnumConst(wireName: r'participant_not_in_roster')
  static const LmsVideoParticipationItemDtoCorrelationStateEnum
  participantNotInRoster =
      _$lmsVideoParticipationItemDtoCorrelationStateEnum_participantNotInRoster;

  static Serializer<LmsVideoParticipationItemDtoCorrelationStateEnum>
  get serializer =>
      _$lmsVideoParticipationItemDtoCorrelationStateEnumSerializer;

  const LmsVideoParticipationItemDtoCorrelationStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsVideoParticipationItemDtoCorrelationStateEnum>
  get values => _$lmsVideoParticipationItemDtoCorrelationStateEnumValues;
  static LmsVideoParticipationItemDtoCorrelationStateEnum valueOf(
    String name,
  ) => _$lmsVideoParticipationItemDtoCorrelationStateEnumValueOf(name);
}
