//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activities_sports_event_view_dto.g.dart';

/// ActivitiesSportsEventViewDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [teamId]
/// * [eventType]
/// * [name]
/// * [sport]
/// * [eventDate]
/// * [venue]
/// * [location]
/// * [opponent]
/// * [result]
/// * [score]
/// * [scoreFor]
/// * [scoreAgainst]
/// * [notes]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class ActivitiesSportsEventViewDto
    implements
        Built<
          ActivitiesSportsEventViewDto,
          ActivitiesSportsEventViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'team_id')
  String? get teamId;

  @BuiltValueField(wireName: r'event_type')
  String get eventType;

  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'sport')
  String? get sport;

  @BuiltValueField(wireName: r'event_date')
  DateTime? get eventDate;

  @BuiltValueField(wireName: r'venue')
  String? get venue;

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'opponent')
  String? get opponent;

  @BuiltValueField(wireName: r'result')
  String? get result;

  @BuiltValueField(wireName: r'score')
  String? get score;

  @BuiltValueField(wireName: r'score_for')
  num? get scoreFor;

  @BuiltValueField(wireName: r'score_against')
  num? get scoreAgainst;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime? get updatedAt;

  ActivitiesSportsEventViewDto._();

  factory ActivitiesSportsEventViewDto([
    void updates(ActivitiesSportsEventViewDtoBuilder b),
  ]) = _$ActivitiesSportsEventViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivitiesSportsEventViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivitiesSportsEventViewDto> get serializer =>
      _$ActivitiesSportsEventViewDtoSerializer();
}

class _$ActivitiesSportsEventViewDtoSerializer
    implements PrimitiveSerializer<ActivitiesSportsEventViewDto> {
  @override
  final Iterable<Type> types = const [
    ActivitiesSportsEventViewDto,
    _$ActivitiesSportsEventViewDto,
  ];

  @override
  final String wireName = r'ActivitiesSportsEventViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivitiesSportsEventViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'team_id';
    yield object.teamId == null
        ? null
        : serializers.serialize(
            object.teamId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'event_type';
    yield serializers.serialize(
      object.eventType,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield object.name == null
        ? null
        : serializers.serialize(
            object.name,
            specifiedType: const FullType.nullable(String),
          );
    yield r'sport';
    yield object.sport == null
        ? null
        : serializers.serialize(
            object.sport,
            specifiedType: const FullType.nullable(String),
          );
    yield r'event_date';
    yield object.eventDate == null
        ? null
        : serializers.serialize(
            object.eventDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'venue';
    yield object.venue == null
        ? null
        : serializers.serialize(
            object.venue,
            specifiedType: const FullType.nullable(String),
          );
    yield r'location';
    yield object.location == null
        ? null
        : serializers.serialize(
            object.location,
            specifiedType: const FullType.nullable(String),
          );
    yield r'opponent';
    yield object.opponent == null
        ? null
        : serializers.serialize(
            object.opponent,
            specifiedType: const FullType.nullable(String),
          );
    yield r'result';
    yield object.result == null
        ? null
        : serializers.serialize(
            object.result,
            specifiedType: const FullType.nullable(String),
          );
    yield r'score';
    yield object.score == null
        ? null
        : serializers.serialize(
            object.score,
            specifiedType: const FullType.nullable(String),
          );
    yield r'score_for';
    yield object.scoreFor == null
        ? null
        : serializers.serialize(
            object.scoreFor,
            specifiedType: const FullType.nullable(num),
          );
    yield r'score_against';
    yield object.scoreAgainst == null
        ? null
        : serializers.serialize(
            object.scoreAgainst,
            specifiedType: const FullType.nullable(num),
          );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'updated_at';
    yield object.updatedAt == null
        ? null
        : serializers.serialize(
            object.updatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivitiesSportsEventViewDto object, {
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
    required ActivitiesSportsEventViewDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'team_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.teamId = valueDes;
          break;
        case r'event_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventType = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.name = valueDes;
          break;
        case r'sport':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.sport = valueDes;
          break;
        case r'event_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.eventDate = valueDes;
          break;
        case r'venue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.venue = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.location = valueDes;
          break;
        case r'opponent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.opponent = valueDes;
          break;
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.result = valueDes;
          break;
        case r'score':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.score = valueDes;
          break;
        case r'score_for':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.scoreFor = valueDes;
          break;
        case r'score_against':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.scoreAgainst = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.notes = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivitiesSportsEventViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivitiesSportsEventViewDtoBuilder();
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
