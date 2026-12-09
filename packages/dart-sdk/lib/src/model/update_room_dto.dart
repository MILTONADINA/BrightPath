//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_room_dto.g.dart';

/// UpdateRoomDto
///
/// Properties:
/// * [roomNumber] - Room number
/// * [roomType] - Room type
/// * [floorNumber] - Floor number
/// * [capacity] - Room capacity
/// * [currentOccupancy] - Current occupancy
/// * [hasBathroom] - Has attached bathroom
/// * [isAccessible] - Is wheelchair accessible
/// * [condition] - Room condition
/// * [isActive] - Whether the room is active
/// * [notes] - Additional notes
@BuiltValue()
abstract class UpdateRoomDto
    implements Built<UpdateRoomDto, UpdateRoomDtoBuilder> {
  /// Room number
  @BuiltValueField(wireName: r'room_number')
  String? get roomNumber;

  /// Room type
  @BuiltValueField(wireName: r'room_type')
  String? get roomType;

  /// Floor number
  @BuiltValueField(wireName: r'floor_number')
  num? get floorNumber;

  /// Room capacity
  @BuiltValueField(wireName: r'capacity')
  num? get capacity;

  /// Current occupancy
  @BuiltValueField(wireName: r'current_occupancy')
  num? get currentOccupancy;

  /// Has attached bathroom
  @BuiltValueField(wireName: r'has_bathroom')
  bool? get hasBathroom;

  /// Is wheelchair accessible
  @BuiltValueField(wireName: r'is_accessible')
  bool? get isAccessible;

  /// Room condition
  @BuiltValueField(wireName: r'condition')
  String? get condition;

  /// Whether the room is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  UpdateRoomDto._();

  factory UpdateRoomDto([void updates(UpdateRoomDtoBuilder b)]) =
      _$UpdateRoomDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateRoomDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateRoomDto> get serializer =>
      _$UpdateRoomDtoSerializer();
}

class _$UpdateRoomDtoSerializer implements PrimitiveSerializer<UpdateRoomDto> {
  @override
  final Iterable<Type> types = const [UpdateRoomDto, _$UpdateRoomDto];

  @override
  final String wireName = r'UpdateRoomDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateRoomDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.roomNumber != null) {
      yield r'room_number';
      yield serializers.serialize(
        object.roomNumber,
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
    if (object.floorNumber != null) {
      yield r'floor_number';
      yield serializers.serialize(
        object.floorNumber,
        specifiedType: const FullType(num),
      );
    }
    if (object.capacity != null) {
      yield r'capacity';
      yield serializers.serialize(
        object.capacity,
        specifiedType: const FullType(num),
      );
    }
    if (object.currentOccupancy != null) {
      yield r'current_occupancy';
      yield serializers.serialize(
        object.currentOccupancy,
        specifiedType: const FullType(num),
      );
    }
    if (object.hasBathroom != null) {
      yield r'has_bathroom';
      yield serializers.serialize(
        object.hasBathroom,
        specifiedType: const FullType(bool),
      );
    }
    if (object.isAccessible != null) {
      yield r'is_accessible';
      yield serializers.serialize(
        object.isAccessible,
        specifiedType: const FullType(bool),
      );
    }
    if (object.condition != null) {
      yield r'condition';
      yield serializers.serialize(
        object.condition,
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
    UpdateRoomDto object, {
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
    required UpdateRoomDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'room_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roomNumber = valueDes;
          break;
        case r'room_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roomType = valueDes;
          break;
        case r'floor_number':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.floorNumber = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.capacity = valueDes;
          break;
        case r'current_occupancy':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentOccupancy = valueDes;
          break;
        case r'has_bathroom':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasBathroom = valueDes;
          break;
        case r'is_accessible':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isAccessible = valueDes;
          break;
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.condition = valueDes;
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
  UpdateRoomDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateRoomDtoBuilder();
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
