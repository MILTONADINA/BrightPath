//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_exam_venue_dto.g.dart';

/// CreateExamVenueDto
///
/// Properties:
/// * [venueName] - Venue name
/// * [capacity] - Seating capacity
/// * [location] - Location
/// * [isActive] - Active flag
@BuiltValue()
abstract class CreateExamVenueDto
    implements Built<CreateExamVenueDto, CreateExamVenueDtoBuilder> {
  /// Venue name
  @BuiltValueField(wireName: r'venue_name')
  String get venueName;

  /// Seating capacity
  @BuiltValueField(wireName: r'capacity')
  num get capacity;

  /// Location
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Active flag
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  CreateExamVenueDto._();

  factory CreateExamVenueDto([void updates(CreateExamVenueDtoBuilder b)]) =
      _$CreateExamVenueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateExamVenueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateExamVenueDto> get serializer =>
      _$CreateExamVenueDtoSerializer();
}

class _$CreateExamVenueDtoSerializer
    implements PrimitiveSerializer<CreateExamVenueDto> {
  @override
  final Iterable<Type> types = const [CreateExamVenueDto, _$CreateExamVenueDto];

  @override
  final String wireName = r'CreateExamVenueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateExamVenueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'venue_name';
    yield serializers.serialize(
      object.venueName,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(num),
    );
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateExamVenueDto object, {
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
    required CreateExamVenueDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'venue_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.venueName = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.capacity = valueDes;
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
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateExamVenueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateExamVenueDtoBuilder();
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
