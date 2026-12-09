//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_career_activity_dto.g.dart';

/// CreateCareerActivityDto
///
/// Properties:
/// * [name] - Activity name
/// * [category] - Activity category
/// * [description] - Activity description
/// * [activityDate] - Activity date in ISO 8601 format
/// * [activityType] - Activity type (career_exploration_activities.activity_type)
/// * [facilitator] - Facilitator name
/// * [maxParticipants] - Maximum participants
@BuiltValue()
abstract class CreateCareerActivityDto
    implements Built<CreateCareerActivityDto, CreateCareerActivityDtoBuilder> {
  /// Activity name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Activity category
  @BuiltValueField(wireName: r'category')
  String? get category;

  /// Activity description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Activity date in ISO 8601 format
  @BuiltValueField(wireName: r'activity_date')
  String? get activityDate;

  /// Activity type (career_exploration_activities.activity_type)
  @BuiltValueField(wireName: r'activity_type')
  String? get activityType;

  /// Facilitator name
  @BuiltValueField(wireName: r'facilitator')
  String? get facilitator;

  /// Maximum participants
  @BuiltValueField(wireName: r'max_participants')
  num? get maxParticipants;

  CreateCareerActivityDto._();

  factory CreateCareerActivityDto([
    void updates(CreateCareerActivityDtoBuilder b),
  ]) = _$CreateCareerActivityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCareerActivityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCareerActivityDto> get serializer =>
      _$CreateCareerActivityDtoSerializer();
}

class _$CreateCareerActivityDtoSerializer
    implements PrimitiveSerializer<CreateCareerActivityDto> {
  @override
  final Iterable<Type> types = const [
    CreateCareerActivityDto,
    _$CreateCareerActivityDto,
  ];

  @override
  final String wireName = r'CreateCareerActivityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCareerActivityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.activityDate != null) {
      yield r'activity_date';
      yield serializers.serialize(
        object.activityDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.activityType != null) {
      yield r'activity_type';
      yield serializers.serialize(
        object.activityType,
        specifiedType: const FullType(String),
      );
    }
    if (object.facilitator != null) {
      yield r'facilitator';
      yield serializers.serialize(
        object.facilitator,
        specifiedType: const FullType(String),
      );
    }
    if (object.maxParticipants != null) {
      yield r'max_participants';
      yield serializers.serialize(
        object.maxParticipants,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateCareerActivityDto object, {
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
    required CreateCareerActivityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'activity_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activityDate = valueDes;
          break;
        case r'activity_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activityType = valueDes;
          break;
        case r'facilitator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.facilitator = valueDes;
          break;
        case r'max_participants':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxParticipants = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateCareerActivityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCareerActivityDtoBuilder();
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
