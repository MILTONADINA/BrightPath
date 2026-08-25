//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_tvet_equipment_dto.g.dart';

/// UpdateTvetEquipmentDto
///
/// Properties:
/// * [status] - Operational status of the equipment
@BuiltValue()
abstract class UpdateTvetEquipmentDto
    implements Built<UpdateTvetEquipmentDto, UpdateTvetEquipmentDtoBuilder> {
  /// Operational status of the equipment
  @BuiltValueField(wireName: r'status')
  String get status;

  UpdateTvetEquipmentDto._();

  factory UpdateTvetEquipmentDto([
    void updates(UpdateTvetEquipmentDtoBuilder b),
  ]) = _$UpdateTvetEquipmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateTvetEquipmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateTvetEquipmentDto> get serializer =>
      _$UpdateTvetEquipmentDtoSerializer();
}

class _$UpdateTvetEquipmentDtoSerializer
    implements PrimitiveSerializer<UpdateTvetEquipmentDto> {
  @override
  final Iterable<Type> types = const [
    UpdateTvetEquipmentDto,
    _$UpdateTvetEquipmentDto,
  ];

  @override
  final String wireName = r'UpdateTvetEquipmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateTvetEquipmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateTvetEquipmentDto object, {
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
    required UpdateTvetEquipmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateTvetEquipmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateTvetEquipmentDtoBuilder();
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
