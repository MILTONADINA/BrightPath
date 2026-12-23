//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'hostel_room_view_dto.g.dart';

/// HostelRoomViewDto
///
/// Properties:
/// * [id]
/// * [hostelId]
/// * [roomNumber]
/// * [capacity]
/// * [floor]
/// * [block]
/// * [roomType]
/// * [isAvailable]
@BuiltValue()
abstract class HostelRoomViewDto
    implements Built<HostelRoomViewDto, HostelRoomViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'hostel_id')
  String get hostelId;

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

  @BuiltValueField(wireName: r'is_available')
  bool get isAvailable;

  HostelRoomViewDto._();

  factory HostelRoomViewDto([void updates(HostelRoomViewDtoBuilder b)]) =
      _$HostelRoomViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HostelRoomViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HostelRoomViewDto> get serializer =>
      _$HostelRoomViewDtoSerializer();
}

class _$HostelRoomViewDtoSerializer
    implements PrimitiveSerializer<HostelRoomViewDto> {
  @override
  final Iterable<Type> types = const [HostelRoomViewDto, _$HostelRoomViewDto];

  @override
  final String wireName = r'HostelRoomViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HostelRoomViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'hostel_id';
    yield serializers.serialize(
      object.hostelId,
      specifiedType: const FullType(String),
    );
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
    yield r'floor';
    yield object.floor == null
        ? null
        : serializers.serialize(
            object.floor,
            specifiedType: const FullType.nullable(num),
          );
    yield r'block';
    yield object.block == null
        ? null
        : serializers.serialize(
            object.block,
            specifiedType: const FullType.nullable(String),
          );
    yield r'room_type';
    yield object.roomType == null
        ? null
        : serializers.serialize(
            object.roomType,
            specifiedType: const FullType.nullable(String),
          );
    yield r'is_available';
    yield serializers.serialize(
      object.isAvailable,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    HostelRoomViewDto object, {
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
    required HostelRoomViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'hostel_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.hostelId = valueDes;
          break;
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
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.floor = valueDes;
          break;
        case r'block':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.block = valueDes;
          break;
        case r'room_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.roomType = valueDes;
          break;
        case r'is_available':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isAvailable = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  HostelRoomViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HostelRoomViewDtoBuilder();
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
