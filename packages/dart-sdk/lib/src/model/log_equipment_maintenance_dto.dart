//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'log_equipment_maintenance_dto.g.dart';

/// LogEquipmentMaintenanceDto
///
/// Properties:
/// * [notes] - Maintenance notes
@BuiltValue()
abstract class LogEquipmentMaintenanceDto
    implements
        Built<LogEquipmentMaintenanceDto, LogEquipmentMaintenanceDtoBuilder> {
  /// Maintenance notes
  @BuiltValueField(wireName: r'notes')
  String get notes;

  LogEquipmentMaintenanceDto._();

  factory LogEquipmentMaintenanceDto([
    void updates(LogEquipmentMaintenanceDtoBuilder b),
  ]) = _$LogEquipmentMaintenanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LogEquipmentMaintenanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LogEquipmentMaintenanceDto> get serializer =>
      _$LogEquipmentMaintenanceDtoSerializer();
}

class _$LogEquipmentMaintenanceDtoSerializer
    implements PrimitiveSerializer<LogEquipmentMaintenanceDto> {
  @override
  final Iterable<Type> types = const [
    LogEquipmentMaintenanceDto,
    _$LogEquipmentMaintenanceDto,
  ];

  @override
  final String wireName = r'LogEquipmentMaintenanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LogEquipmentMaintenanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'notes';
    yield serializers.serialize(
      object.notes,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LogEquipmentMaintenanceDto object, {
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
    required LogEquipmentMaintenanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  LogEquipmentMaintenanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LogEquipmentMaintenanceDtoBuilder();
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
