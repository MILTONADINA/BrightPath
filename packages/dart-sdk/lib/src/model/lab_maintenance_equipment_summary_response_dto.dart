//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lab_maintenance_equipment_summary_response_dto.g.dart';

/// LabMaintenanceEquipmentSummaryResponseDto
///
/// Properties:
/// * [name]
/// * [assetCode]
@BuiltValue()
abstract class LabMaintenanceEquipmentSummaryResponseDto
    implements
        Built<
          LabMaintenanceEquipmentSummaryResponseDto,
          LabMaintenanceEquipmentSummaryResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'asset_code')
  String get assetCode;

  LabMaintenanceEquipmentSummaryResponseDto._();

  factory LabMaintenanceEquipmentSummaryResponseDto([
    void updates(LabMaintenanceEquipmentSummaryResponseDtoBuilder b),
  ]) = _$LabMaintenanceEquipmentSummaryResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LabMaintenanceEquipmentSummaryResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LabMaintenanceEquipmentSummaryResponseDto> get serializer =>
      _$LabMaintenanceEquipmentSummaryResponseDtoSerializer();
}

class _$LabMaintenanceEquipmentSummaryResponseDtoSerializer
    implements PrimitiveSerializer<LabMaintenanceEquipmentSummaryResponseDto> {
  @override
  final Iterable<Type> types = const [
    LabMaintenanceEquipmentSummaryResponseDto,
    _$LabMaintenanceEquipmentSummaryResponseDto,
  ];

  @override
  final String wireName = r'LabMaintenanceEquipmentSummaryResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LabMaintenanceEquipmentSummaryResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'asset_code';
    yield serializers.serialize(
      object.assetCode,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LabMaintenanceEquipmentSummaryResponseDto object, {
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
    required LabMaintenanceEquipmentSummaryResponseDtoBuilder result,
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
        case r'asset_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LabMaintenanceEquipmentSummaryResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LabMaintenanceEquipmentSummaryResponseDtoBuilder();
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
