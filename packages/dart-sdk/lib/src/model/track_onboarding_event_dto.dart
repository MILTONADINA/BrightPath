//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'track_onboarding_event_dto.g.dart';

/// TrackOnboardingEventDto
///
/// Properties:
/// * [eventType] - Type of onboarding event
/// * [stepName] - Name of the onboarding step
/// * [startedAt] - When the step started (ISO)
/// * [completedAt] - When the step completed (ISO)
/// * [metadata] - Additional metadata for the event
@BuiltValue()
abstract class TrackOnboardingEventDto
    implements Built<TrackOnboardingEventDto, TrackOnboardingEventDtoBuilder> {
  /// Type of onboarding event
  @BuiltValueField(wireName: r'eventType')
  TrackOnboardingEventDtoEventTypeEnum get eventType;
  // enum eventTypeEnum {  step_started,  step_completed,  step_abandoned,  onboarding_completed,  };

  /// Name of the onboarding step
  @BuiltValueField(wireName: r'stepName')
  String? get stepName;

  /// When the step started (ISO)
  @BuiltValueField(wireName: r'startedAt')
  String? get startedAt;

  /// When the step completed (ISO)
  @BuiltValueField(wireName: r'completedAt')
  String? get completedAt;

  /// Additional metadata for the event
  @BuiltValueField(wireName: r'metadata')
  JsonObject? get metadata;

  TrackOnboardingEventDto._();

  factory TrackOnboardingEventDto([
    void updates(TrackOnboardingEventDtoBuilder b),
  ]) = _$TrackOnboardingEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TrackOnboardingEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TrackOnboardingEventDto> get serializer =>
      _$TrackOnboardingEventDtoSerializer();
}

class _$TrackOnboardingEventDtoSerializer
    implements PrimitiveSerializer<TrackOnboardingEventDto> {
  @override
  final Iterable<Type> types = const [
    TrackOnboardingEventDto,
    _$TrackOnboardingEventDto,
  ];

  @override
  final String wireName = r'TrackOnboardingEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TrackOnboardingEventDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'eventType';
    yield serializers.serialize(
      object.eventType,
      specifiedType: const FullType(TrackOnboardingEventDtoEventTypeEnum),
    );
    if (object.stepName != null) {
      yield r'stepName';
      yield serializers.serialize(
        object.stepName,
        specifiedType: const FullType(String),
      );
    }
    if (object.startedAt != null) {
      yield r'startedAt';
      yield serializers.serialize(
        object.startedAt,
        specifiedType: const FullType(String),
      );
    }
    if (object.completedAt != null) {
      yield r'completedAt';
      yield serializers.serialize(
        object.completedAt,
        specifiedType: const FullType(String),
      );
    }
    if (object.metadata != null) {
      yield r'metadata';
      yield serializers.serialize(
        object.metadata,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TrackOnboardingEventDto object, {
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
    required TrackOnboardingEventDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'eventType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TrackOnboardingEventDtoEventTypeEnum,
                    ),
                  )
                  as TrackOnboardingEventDtoEventTypeEnum;
          result.eventType = valueDes;
          break;
        case r'stepName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.stepName = valueDes;
          break;
        case r'startedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startedAt = valueDes;
          break;
        case r'completedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.completedAt = valueDes;
          break;
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.metadata = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TrackOnboardingEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TrackOnboardingEventDtoBuilder();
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

class TrackOnboardingEventDtoEventTypeEnum extends EnumClass {
  /// Type of onboarding event
  @BuiltValueEnumConst(wireName: r'step_started')
  static const TrackOnboardingEventDtoEventTypeEnum stepStarted =
      _$trackOnboardingEventDtoEventTypeEnum_stepStarted;

  /// Type of onboarding event
  @BuiltValueEnumConst(wireName: r'step_completed')
  static const TrackOnboardingEventDtoEventTypeEnum stepCompleted =
      _$trackOnboardingEventDtoEventTypeEnum_stepCompleted;

  /// Type of onboarding event
  @BuiltValueEnumConst(wireName: r'step_abandoned')
  static const TrackOnboardingEventDtoEventTypeEnum stepAbandoned =
      _$trackOnboardingEventDtoEventTypeEnum_stepAbandoned;

  /// Type of onboarding event
  @BuiltValueEnumConst(wireName: r'onboarding_completed')
  static const TrackOnboardingEventDtoEventTypeEnum onboardingCompleted =
      _$trackOnboardingEventDtoEventTypeEnum_onboardingCompleted;

  static Serializer<TrackOnboardingEventDtoEventTypeEnum> get serializer =>
      _$trackOnboardingEventDtoEventTypeEnumSerializer;

  const TrackOnboardingEventDtoEventTypeEnum._(String name) : super(name);

  static BuiltSet<TrackOnboardingEventDtoEventTypeEnum> get values =>
      _$trackOnboardingEventDtoEventTypeEnumValues;
  static TrackOnboardingEventDtoEventTypeEnum valueOf(String name) =>
      _$trackOnboardingEventDtoEventTypeEnumValueOf(name);
}
