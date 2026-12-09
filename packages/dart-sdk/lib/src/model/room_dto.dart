//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'room_dto.g.dart';

/// RoomDto
///
/// Properties:
/// * [name] - Room name
/// * [capacity] - Room capacity
/// * [rows] - Number of rows
/// * [columns] - Number of columns
@BuiltValue()
abstract class RoomDto implements Built<RoomDto, RoomDtoBuilder> {
  /// Room name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Room capacity
  @BuiltValueField(wireName: r'capacity')
  num get capacity;

  /// Number of rows
  @BuiltValueField(wireName: r'rows')
  num get rows;

  /// Number of columns
  @BuiltValueField(wireName: r'columns')
  num get columns;

  RoomDto._();

  factory RoomDto([void updates(RoomDtoBuilder b)]) = _$RoomDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoomDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoomDto> get serializer => _$RoomDtoSerializer();
}

class _$RoomDtoSerializer implements PrimitiveSerializer<RoomDto> {
  @override
  final Iterable<Type> types = const [RoomDto, _$RoomDto];

  @override
  final String wireName = r'RoomDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoomDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(num),
    );
    yield r'rows';
    yield serializers.serialize(
      object.rows,
      specifiedType: const FullType(num),
    );
    yield r'columns';
    yield serializers.serialize(
      object.columns,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoomDto object, {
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
    required RoomDtoBuilder result,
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
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.capacity = valueDes;
          break;
        case r'rows':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rows = valueDes;
          break;
        case r'columns':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.columns = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RoomDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoomDtoBuilder();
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
