//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_sports_event_dto.g.dart';

/// CreateSportsEventDto
///
/// Properties:
/// * [name] - Event name
/// * [sport] - Sport
/// * [opponent] - Opponent team/school name
/// * [location] - Event location
/// * [eventDate] - Event date
/// * [notes] - Additional notes
@BuiltValue()
abstract class CreateSportsEventDto
    implements Built<CreateSportsEventDto, CreateSportsEventDtoBuilder> {
  /// Event name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Sport
  @BuiltValueField(wireName: r'sport')
  String get sport;

  /// Opponent team/school name
  @BuiltValueField(wireName: r'opponent')
  String? get opponent;

  /// Event location
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Event date
  @BuiltValueField(wireName: r'event_date')
  String get eventDate;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreateSportsEventDto._();

  factory CreateSportsEventDto([void updates(CreateSportsEventDtoBuilder b)]) =
      _$CreateSportsEventDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateSportsEventDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateSportsEventDto> get serializer =>
      _$CreateSportsEventDtoSerializer();
}

class _$CreateSportsEventDtoSerializer
    implements PrimitiveSerializer<CreateSportsEventDto> {
  @override
  final Iterable<Type> types = const [
    CreateSportsEventDto,
    _$CreateSportsEventDto,
  ];

  @override
  final String wireName = r'CreateSportsEventDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateSportsEventDto object, {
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
    if (object.opponent != null) {
      yield r'opponent';
      yield serializers.serialize(
        object.opponent,
        specifiedType: const FullType(String),
      );
    }
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    yield r'event_date';
    yield serializers.serialize(
      object.eventDate,
      specifiedType: const FullType(String),
    );
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateSportsEventDto object, {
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
    required CreateSportsEventDtoBuilder result,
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
        case r'opponent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.opponent = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'event_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventDate = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateSportsEventDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateSportsEventDtoBuilder();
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
