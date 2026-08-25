//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_facility_dto.g.dart';

/// UpdateFacilityDto
///
/// Properties:
/// * [name]
/// * [type]
/// * [building]
/// * [floor]
/// * [capacity]
/// * [status]
/// * [description]
@BuiltValue()
abstract class UpdateFacilityDto
    implements Built<UpdateFacilityDto, UpdateFacilityDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'type')
  String? get type;

  @BuiltValueField(wireName: r'building')
  String? get building;

  @BuiltValueField(wireName: r'floor')
  String? get floor;

  @BuiltValueField(wireName: r'capacity')
  num? get capacity;

  @BuiltValueField(wireName: r'status')
  UpdateFacilityDtoStatusEnum? get status;
  // enum statusEnum {  active,  inactive,  maintenance,  };

  @BuiltValueField(wireName: r'description')
  String? get description;

  UpdateFacilityDto._();

  factory UpdateFacilityDto([void updates(UpdateFacilityDtoBuilder b)]) =
      _$UpdateFacilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateFacilityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateFacilityDto> get serializer =>
      _$UpdateFacilityDtoSerializer();
}

class _$UpdateFacilityDtoSerializer
    implements PrimitiveSerializer<UpdateFacilityDto> {
  @override
  final Iterable<Type> types = const [UpdateFacilityDto, _$UpdateFacilityDto];

  @override
  final String wireName = r'UpdateFacilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateFacilityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.type != null) {
      yield r'type';
      yield serializers.serialize(
        object.type,
        specifiedType: const FullType(String),
      );
    }
    if (object.building != null) {
      yield r'building';
      yield serializers.serialize(
        object.building,
        specifiedType: const FullType(String),
      );
    }
    if (object.floor != null) {
      yield r'floor';
      yield serializers.serialize(
        object.floor,
        specifiedType: const FullType(String),
      );
    }
    if (object.capacity != null) {
      yield r'capacity';
      yield serializers.serialize(
        object.capacity,
        specifiedType: const FullType(num),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdateFacilityDtoStatusEnum),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateFacilityDto object, {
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
    required UpdateFacilityDtoBuilder result,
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
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'building':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.building = valueDes;
          break;
        case r'floor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.floor = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.capacity = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(UpdateFacilityDtoStatusEnum),
                  )
                  as UpdateFacilityDtoStatusEnum;
          result.status = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateFacilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateFacilityDtoBuilder();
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

class UpdateFacilityDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const UpdateFacilityDtoStatusEnum active =
      _$updateFacilityDtoStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'inactive')
  static const UpdateFacilityDtoStatusEnum inactive =
      _$updateFacilityDtoStatusEnum_inactive;
  @BuiltValueEnumConst(wireName: r'maintenance')
  static const UpdateFacilityDtoStatusEnum maintenance =
      _$updateFacilityDtoStatusEnum_maintenance;

  static Serializer<UpdateFacilityDtoStatusEnum> get serializer =>
      _$updateFacilityDtoStatusEnumSerializer;

  const UpdateFacilityDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateFacilityDtoStatusEnum> get values =>
      _$updateFacilityDtoStatusEnumValues;
  static UpdateFacilityDtoStatusEnum valueOf(String name) =>
      _$updateFacilityDtoStatusEnumValueOf(name);
}
