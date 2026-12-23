//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'hostel_view_dto.g.dart';

/// HostelViewDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [hostelCode]
/// * [hostelName]
/// * [hostelType]
/// * [location]
/// * [messAttached]
/// * [isActive]
/// * [totalRooms]
/// * [totalCapacity]
@BuiltValue()
abstract class HostelViewDto
    implements Built<HostelViewDto, HostelViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'hostel_code')
  String get hostelCode;

  @BuiltValueField(wireName: r'hostel_name')
  String get hostelName;

  @BuiltValueField(wireName: r'hostel_type')
  String? get hostelType;

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'mess_attached')
  bool get messAttached;

  @BuiltValueField(wireName: r'is_active')
  bool get isActive;

  @BuiltValueField(wireName: r'total_rooms')
  num get totalRooms;

  @BuiltValueField(wireName: r'total_capacity')
  num get totalCapacity;

  HostelViewDto._();

  factory HostelViewDto([void updates(HostelViewDtoBuilder b)]) =
      _$HostelViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HostelViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HostelViewDto> get serializer =>
      _$HostelViewDtoSerializer();
}

class _$HostelViewDtoSerializer implements PrimitiveSerializer<HostelViewDto> {
  @override
  final Iterable<Type> types = const [HostelViewDto, _$HostelViewDto];

  @override
  final String wireName = r'HostelViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HostelViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'hostel_code';
    yield serializers.serialize(
      object.hostelCode,
      specifiedType: const FullType(String),
    );
    yield r'hostel_name';
    yield serializers.serialize(
      object.hostelName,
      specifiedType: const FullType(String),
    );
    yield r'hostel_type';
    yield object.hostelType == null
        ? null
        : serializers.serialize(
            object.hostelType,
            specifiedType: const FullType.nullable(String),
          );
    yield r'location';
    yield object.location == null
        ? null
        : serializers.serialize(
            object.location,
            specifiedType: const FullType.nullable(String),
          );
    yield r'mess_attached';
    yield serializers.serialize(
      object.messAttached,
      specifiedType: const FullType(bool),
    );
    yield r'is_active';
    yield serializers.serialize(
      object.isActive,
      specifiedType: const FullType(bool),
    );
    yield r'total_rooms';
    yield serializers.serialize(
      object.totalRooms,
      specifiedType: const FullType(num),
    );
    yield r'total_capacity';
    yield serializers.serialize(
      object.totalCapacity,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    HostelViewDto object, {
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
    required HostelViewDtoBuilder result,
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
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'hostel_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.hostelCode = valueDes;
          break;
        case r'hostel_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.hostelName = valueDes;
          break;
        case r'hostel_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.hostelType = valueDes;
          break;
        case r'location':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.location = valueDes;
          break;
        case r'mess_attached':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.messAttached = valueDes;
          break;
        case r'is_active':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isActive = valueDes;
          break;
        case r'total_rooms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.totalRooms = valueDes;
          break;
        case r'total_capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.totalCapacity = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  HostelViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HostelViewDtoBuilder();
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
