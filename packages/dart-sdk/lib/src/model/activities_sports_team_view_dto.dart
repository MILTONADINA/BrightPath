//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activities_sports_team_view_dto.g.dart';

/// ActivitiesSportsTeamViewDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [name]
/// * [sport]
/// * [category]
/// * [isActive]
/// * [coachId]
/// * [captainId]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class ActivitiesSportsTeamViewDto
    implements
        Built<ActivitiesSportsTeamViewDto, ActivitiesSportsTeamViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'sport')
  String get sport;

  @BuiltValueField(wireName: r'category')
  String? get category;

  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  @BuiltValueField(wireName: r'coach_id')
  String? get coachId;

  @BuiltValueField(wireName: r'captain_id')
  String? get captainId;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime? get updatedAt;

  ActivitiesSportsTeamViewDto._();

  factory ActivitiesSportsTeamViewDto([
    void updates(ActivitiesSportsTeamViewDtoBuilder b),
  ]) = _$ActivitiesSportsTeamViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivitiesSportsTeamViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivitiesSportsTeamViewDto> get serializer =>
      _$ActivitiesSportsTeamViewDtoSerializer();
}

class _$ActivitiesSportsTeamViewDtoSerializer
    implements PrimitiveSerializer<ActivitiesSportsTeamViewDto> {
  @override
  final Iterable<Type> types = const [
    ActivitiesSportsTeamViewDto,
    _$ActivitiesSportsTeamViewDto,
  ];

  @override
  final String wireName = r'ActivitiesSportsTeamViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivitiesSportsTeamViewDto object, {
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
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'sport';
    yield serializers.serialize(
      object.sport,
      specifiedType: const FullType(String),
    );
    yield r'category';
    yield object.category == null
        ? null
        : serializers.serialize(
            object.category,
            specifiedType: const FullType.nullable(String),
          );
    yield r'is_active';
    yield object.isActive == null
        ? null
        : serializers.serialize(
            object.isActive,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'coach_id';
    yield object.coachId == null
        ? null
        : serializers.serialize(
            object.coachId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'captain_id';
    yield object.captainId == null
        ? null
        : serializers.serialize(
            object.captainId,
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
    ActivitiesSportsTeamViewDto object, {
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
    required ActivitiesSportsTeamViewDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'sport':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sport = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.category = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.isActive = valueDes;
          break;
        case r'coach_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.coachId = valueDes;
          break;
        case r'captain_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.captainId = valueDes;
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
  ActivitiesSportsTeamViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivitiesSportsTeamViewDtoBuilder();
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
