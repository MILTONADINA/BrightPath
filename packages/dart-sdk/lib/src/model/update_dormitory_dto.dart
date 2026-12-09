//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_dormitory_dto.g.dart';

/// UpdateDormitoryDto
///
/// Properties:
/// * [name] - Dormitory name
/// * [code] - Dormitory code
/// * [description] - Dormitory description
/// * [genderRestriction] - Gender restriction
/// * [capacity] - Total capacity
/// * [currentOccupancy] - Current occupancy count
/// * [wardenId] - Warden staff ID
/// * [assistantWardenId] - Assistant warden staff ID
/// * [buildingNumber] - Building number
/// * [floorCount] - Number of floors
/// * [isActive] - Whether the dormitory is active
@BuiltValue()
abstract class UpdateDormitoryDto
    implements Built<UpdateDormitoryDto, UpdateDormitoryDtoBuilder> {
  /// Dormitory name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Dormitory code
  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Dormitory description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Gender restriction
  @BuiltValueField(wireName: r'gender_restriction')
  String? get genderRestriction;

  /// Total capacity
  @BuiltValueField(wireName: r'capacity')
  num? get capacity;

  /// Current occupancy count
  @BuiltValueField(wireName: r'current_occupancy')
  num? get currentOccupancy;

  /// Warden staff ID
  @BuiltValueField(wireName: r'warden_id')
  String? get wardenId;

  /// Assistant warden staff ID
  @BuiltValueField(wireName: r'assistant_warden_id')
  String? get assistantWardenId;

  /// Building number
  @BuiltValueField(wireName: r'building_number')
  String? get buildingNumber;

  /// Number of floors
  @BuiltValueField(wireName: r'floor_count')
  num? get floorCount;

  /// Whether the dormitory is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  UpdateDormitoryDto._();

  factory UpdateDormitoryDto([void updates(UpdateDormitoryDtoBuilder b)]) =
      _$UpdateDormitoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateDormitoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateDormitoryDto> get serializer =>
      _$UpdateDormitoryDtoSerializer();
}

class _$UpdateDormitoryDtoSerializer
    implements PrimitiveSerializer<UpdateDormitoryDto> {
  @override
  final Iterable<Type> types = const [UpdateDormitoryDto, _$UpdateDormitoryDto];

  @override
  final String wireName = r'UpdateDormitoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateDormitoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.genderRestriction != null) {
      yield r'gender_restriction';
      yield serializers.serialize(
        object.genderRestriction,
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
    if (object.currentOccupancy != null) {
      yield r'current_occupancy';
      yield serializers.serialize(
        object.currentOccupancy,
        specifiedType: const FullType(num),
      );
    }
    if (object.wardenId != null) {
      yield r'warden_id';
      yield serializers.serialize(
        object.wardenId,
        specifiedType: const FullType(String),
      );
    }
    if (object.assistantWardenId != null) {
      yield r'assistant_warden_id';
      yield serializers.serialize(
        object.assistantWardenId,
        specifiedType: const FullType(String),
      );
    }
    if (object.buildingNumber != null) {
      yield r'building_number';
      yield serializers.serialize(
        object.buildingNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.floorCount != null) {
      yield r'floor_count';
      yield serializers.serialize(
        object.floorCount,
        specifiedType: const FullType(num),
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
    UpdateDormitoryDto object, {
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
    required UpdateDormitoryDtoBuilder result,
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
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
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
        case r'gender_restriction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.genderRestriction = valueDes;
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
        case r'warden_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.wardenId = valueDes;
          break;
        case r'assistant_warden_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assistantWardenId = valueDes;
          break;
        case r'building_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.buildingNumber = valueDes;
          break;
        case r'floor_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.floorCount = valueDes;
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
  UpdateDormitoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateDormitoryDtoBuilder();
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
