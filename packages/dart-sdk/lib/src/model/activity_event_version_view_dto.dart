//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_event_version_view_dto.g.dart';

/// ActivityEventVersionViewDto
///
/// Properties:
/// * [eventId]
/// * [version]
/// * [startsAt]
/// * [endsAt]
@BuiltValue()
abstract class ActivityEventVersionViewDto
    implements
        Built<ActivityEventVersionViewDto, ActivityEventVersionViewDtoBuilder> {
  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'starts_at')
  DateTime get startsAt;

  @BuiltValueField(wireName: r'ends_at')
  DateTime get endsAt;

  ActivityEventVersionViewDto._();

  factory ActivityEventVersionViewDto([
    void updates(ActivityEventVersionViewDtoBuilder b),
  ]) = _$ActivityEventVersionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityEventVersionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityEventVersionViewDto> get serializer =>
      _$ActivityEventVersionViewDtoSerializer();
}

class _$ActivityEventVersionViewDtoSerializer
    implements PrimitiveSerializer<ActivityEventVersionViewDto> {
  @override
  final Iterable<Type> types = const [
    ActivityEventVersionViewDto,
    _$ActivityEventVersionViewDto,
  ];

  @override
  final String wireName = r'ActivityEventVersionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityEventVersionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'starts_at';
    yield serializers.serialize(
      object.startsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'ends_at';
    yield serializers.serialize(
      object.endsAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityEventVersionViewDto object, {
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
    required ActivityEventVersionViewDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'starts_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.startsAt = valueDes;
          break;
        case r'ends_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.endsAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivityEventVersionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityEventVersionViewDtoBuilder();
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
