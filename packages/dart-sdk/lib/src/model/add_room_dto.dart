//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'add_room_dto.g.dart';

/// AddRoomDto
///
/// Properties:
/// * [roomNumber]
/// * [capacity]
/// * [floor]
/// * [block]
/// * [roomType]
@BuiltValue()
abstract class AddRoomDto implements Built<AddRoomDto, AddRoomDtoBuilder> {
  @BuiltValueField(wireName: r'room_number')
  String get roomNumber;

  @BuiltValueField(wireName: r'capacity')
  num get capacity;

  @BuiltValueField(wireName: r'floor')
  num? get floor;

  @BuiltValueField(wireName: r'block')
  String? get block;

  @BuiltValueField(wireName: r'room_type')
  String? get roomType;

  AddRoomDto._();

  factory AddRoomDto([void updates(AddRoomDtoBuilder b)]) = _$AddRoomDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AddRoomDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AddRoomDto> get serializer => _$AddRoomDtoSerializer();
}

class _$AddRoomDtoSerializer implements PrimitiveSerializer<AddRoomDto> {
  @override
  final Iterable<Type> types = const [AddRoomDto, _$AddRoomDto];

  @override
  final String wireName = r'AddRoomDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AddRoomDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'room_number';
    yield serializers.serialize(
      object.roomNumber,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(num),
    );
    if (object.floor != null) {
      yield r'floor';
      yield serializers.serialize(
        object.floor,
        specifiedType: const FullType(num),
      );
    }
    if (object.block != null) {
      yield r'block';
      yield serializers.serialize(
        object.block,
        specifiedType: const FullType(String),
      );
    }
    if (object.roomType != null) {
      yield r'room_type';
      yield serializers.serialize(
        object.roomType,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AddRoomDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AddRoomDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'room_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.roomNumber = valueDes;
          break;
        case r'capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.capacity = valueDes;
          break;
        case r'floor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.floor = valueDes;
          break;
        case r'block':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.block = valueDes;
          break;
        case r'room_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.roomType = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AddRoomDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AddRoomDtoBuilder();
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
