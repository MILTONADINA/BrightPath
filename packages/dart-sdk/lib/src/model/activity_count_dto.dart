//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_count_dto.g.dart';

/// ActivityCountDto
///
/// Properties:
/// * [activityParticipation]
/// * [activitySessions]
@BuiltValue()
abstract class ActivityCountDto
    implements Built<ActivityCountDto, ActivityCountDtoBuilder> {
  @BuiltValueField(wireName: r'activity_participation')
  num get activityParticipation;

  @BuiltValueField(wireName: r'activity_sessions')
  num get activitySessions;

  ActivityCountDto._();

  factory ActivityCountDto([void updates(ActivityCountDtoBuilder b)]) =
      _$ActivityCountDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityCountDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityCountDto> get serializer =>
      _$ActivityCountDtoSerializer();
}

class _$ActivityCountDtoSerializer
    implements PrimitiveSerializer<ActivityCountDto> {
  @override
  final Iterable<Type> types = const [ActivityCountDto, _$ActivityCountDto];

  @override
  final String wireName = r'ActivityCountDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityCountDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'activity_participation';
    yield serializers.serialize(
      object.activityParticipation,
      specifiedType: const FullType(num),
    );
    yield r'activity_sessions';
    yield serializers.serialize(
      object.activitySessions,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityCountDto object, {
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
    required ActivityCountDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'activity_participation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.activityParticipation = valueDes;
          break;
        case r'activity_sessions':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.activitySessions = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivityCountDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityCountDtoBuilder();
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
