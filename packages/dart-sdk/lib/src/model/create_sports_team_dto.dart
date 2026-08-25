//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_sports_team_dto.g.dart';

/// CreateSportsTeamDto
///
/// Properties:
/// * [name] - Team name
/// * [sport] - Sport
/// * [category] - Category (e.g., U14, U16, Open)
/// * [coachId] - Coach user ID
@BuiltValue()
abstract class CreateSportsTeamDto
    implements Built<CreateSportsTeamDto, CreateSportsTeamDtoBuilder> {
  /// Team name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Sport
  @BuiltValueField(wireName: r'sport')
  String get sport;

  /// Category (e.g., U14, U16, Open)
  @BuiltValueField(wireName: r'category')
  String? get category;

  /// Coach user ID
  @BuiltValueField(wireName: r'coach_id')
  String? get coachId;

  CreateSportsTeamDto._();

  factory CreateSportsTeamDto([void updates(CreateSportsTeamDtoBuilder b)]) =
      _$CreateSportsTeamDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateSportsTeamDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateSportsTeamDto> get serializer =>
      _$CreateSportsTeamDtoSerializer();
}

class _$CreateSportsTeamDtoSerializer
    implements PrimitiveSerializer<CreateSportsTeamDto> {
  @override
  final Iterable<Type> types = const [
    CreateSportsTeamDto,
    _$CreateSportsTeamDto,
  ];

  @override
  final String wireName = r'CreateSportsTeamDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateSportsTeamDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(String),
      );
    }
    if (object.coachId != null) {
      yield r'coach_id';
      yield serializers.serialize(
        object.coachId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateSportsTeamDto object, {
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
    required CreateSportsTeamDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        case r'coach_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.coachId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateSportsTeamDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateSportsTeamDtoBuilder();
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
