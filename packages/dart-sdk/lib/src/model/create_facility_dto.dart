//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_facility_dto.g.dart';

/// CreateFacilityDto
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
abstract class CreateFacilityDto
    implements Built<CreateFacilityDto, CreateFacilityDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'type')
  String? get type;

  @BuiltValueField(wireName: r'building')
  String? get building;

  @BuiltValueField(wireName: r'floor')
  String? get floor;

  @BuiltValueField(wireName: r'capacity')
  num? get capacity;

  @BuiltValueField(wireName: r'status')
  CreateFacilityDtoStatusEnum? get status;
  // enum statusEnum {  active,  inactive,  maintenance,  };

  @BuiltValueField(wireName: r'description')
  String? get description;

  CreateFacilityDto._();

  factory CreateFacilityDto([void updates(CreateFacilityDtoBuilder b)]) =
      _$CreateFacilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateFacilityDtoBuilder b) =>
      b..status = CreateFacilityDtoStatusEnum.valueOf('active');

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateFacilityDto> get serializer =>
      _$CreateFacilityDtoSerializer();
}

class _$CreateFacilityDtoSerializer
    implements PrimitiveSerializer<CreateFacilityDto> {
  @override
  final Iterable<Type> types = const [CreateFacilityDto, _$CreateFacilityDto];

  @override
  final String wireName = r'CreateFacilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateFacilityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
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
        specifiedType: const FullType(CreateFacilityDtoStatusEnum),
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
    CreateFacilityDto object, {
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
    required CreateFacilityDtoBuilder result,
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
                    specifiedType: const FullType(CreateFacilityDtoStatusEnum),
                  )
                  as CreateFacilityDtoStatusEnum;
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
  CreateFacilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateFacilityDtoBuilder();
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

class CreateFacilityDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const CreateFacilityDtoStatusEnum active =
      _$createFacilityDtoStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'inactive')
  static const CreateFacilityDtoStatusEnum inactive =
      _$createFacilityDtoStatusEnum_inactive;
  @BuiltValueEnumConst(wireName: r'maintenance')
  static const CreateFacilityDtoStatusEnum maintenance =
      _$createFacilityDtoStatusEnum_maintenance;

  static Serializer<CreateFacilityDtoStatusEnum> get serializer =>
      _$createFacilityDtoStatusEnumSerializer;

  const CreateFacilityDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CreateFacilityDtoStatusEnum> get values =>
      _$createFacilityDtoStatusEnumValues;
  static CreateFacilityDtoStatusEnum valueOf(String name) =>
      _$createFacilityDtoStatusEnumValueOf(name);
}
