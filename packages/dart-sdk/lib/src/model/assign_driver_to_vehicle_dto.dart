//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_driver_to_vehicle_dto.g.dart';

/// AssignDriverToVehicleDto
///
/// Properties:
/// * [vehicleId] - Vehicle ID to assign
@BuiltValue()
abstract class AssignDriverToVehicleDto
    implements
        Built<AssignDriverToVehicleDto, AssignDriverToVehicleDtoBuilder> {
  /// Vehicle ID to assign
  @BuiltValueField(wireName: r'vehicleId')
  String get vehicleId;

  AssignDriverToVehicleDto._();

  factory AssignDriverToVehicleDto([
    void updates(AssignDriverToVehicleDtoBuilder b),
  ]) = _$AssignDriverToVehicleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignDriverToVehicleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignDriverToVehicleDto> get serializer =>
      _$AssignDriverToVehicleDtoSerializer();
}

class _$AssignDriverToVehicleDtoSerializer
    implements PrimitiveSerializer<AssignDriverToVehicleDto> {
  @override
  final Iterable<Type> types = const [
    AssignDriverToVehicleDto,
    _$AssignDriverToVehicleDto,
  ];

  @override
  final String wireName = r'AssignDriverToVehicleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignDriverToVehicleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'vehicleId';
    yield serializers.serialize(
      object.vehicleId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignDriverToVehicleDto object, {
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
    required AssignDriverToVehicleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'vehicleId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.vehicleId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignDriverToVehicleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignDriverToVehicleDtoBuilder();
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
