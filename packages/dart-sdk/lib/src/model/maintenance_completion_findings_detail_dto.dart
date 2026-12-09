//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/maintenance_completion_part_row_dto.dart';
import 'package:brightpath_api/src/model/maintenance_completion_meter_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'maintenance_completion_findings_detail_dto.g.dart';

/// MaintenanceCompletionFindingsDetailDto
///
/// Properties:
/// * [parts]
/// * [meterReadings]
@BuiltValue()
abstract class MaintenanceCompletionFindingsDetailDto
    implements
        Built<
          MaintenanceCompletionFindingsDetailDto,
          MaintenanceCompletionFindingsDetailDtoBuilder
        > {
  @BuiltValueField(wireName: r'parts')
  BuiltList<MaintenanceCompletionPartRowDto> get parts;

  @BuiltValueField(wireName: r'meter_readings')
  BuiltList<MaintenanceCompletionMeterRowDto> get meterReadings;

  MaintenanceCompletionFindingsDetailDto._();

  factory MaintenanceCompletionFindingsDetailDto([
    void updates(MaintenanceCompletionFindingsDetailDtoBuilder b),
  ]) = _$MaintenanceCompletionFindingsDetailDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MaintenanceCompletionFindingsDetailDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MaintenanceCompletionFindingsDetailDto> get serializer =>
      _$MaintenanceCompletionFindingsDetailDtoSerializer();
}

class _$MaintenanceCompletionFindingsDetailDtoSerializer
    implements PrimitiveSerializer<MaintenanceCompletionFindingsDetailDto> {
  @override
  final Iterable<Type> types = const [
    MaintenanceCompletionFindingsDetailDto,
    _$MaintenanceCompletionFindingsDetailDto,
  ];

  @override
  final String wireName = r'MaintenanceCompletionFindingsDetailDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MaintenanceCompletionFindingsDetailDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'parts';
    yield serializers.serialize(
      object.parts,
      specifiedType: const FullType(BuiltList, [
        FullType(MaintenanceCompletionPartRowDto),
      ]),
    );
    yield r'meter_readings';
    yield serializers.serialize(
      object.meterReadings,
      specifiedType: const FullType(BuiltList, [
        FullType(MaintenanceCompletionMeterRowDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MaintenanceCompletionFindingsDetailDto object, {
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
    required MaintenanceCompletionFindingsDetailDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'parts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(MaintenanceCompletionPartRowDto),
                    ]),
                  )
                  as BuiltList<MaintenanceCompletionPartRowDto>;
          result.parts.replace(valueDes);
          break;
        case r'meter_readings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(MaintenanceCompletionMeterRowDto),
                    ]),
                  )
                  as BuiltList<MaintenanceCompletionMeterRowDto>;
          result.meterReadings.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MaintenanceCompletionFindingsDetailDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MaintenanceCompletionFindingsDetailDtoBuilder();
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
