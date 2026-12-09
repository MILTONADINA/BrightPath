//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/maintenance_meter_reading_dto.dart';
import 'package:brightpath_api/src/model/maintenance_completion_part_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'maintenance_completion_findings_dto.g.dart';

/// MaintenanceCompletionFindingsDto
///
/// Properties:
/// * [parts]
/// * [meterReadings]
@BuiltValue()
abstract class MaintenanceCompletionFindingsDto
    implements
        Built<
          MaintenanceCompletionFindingsDto,
          MaintenanceCompletionFindingsDtoBuilder
        > {
  @BuiltValueField(wireName: r'parts')
  BuiltList<MaintenanceCompletionPartDto> get parts;

  @BuiltValueField(wireName: r'meterReadings')
  BuiltList<MaintenanceMeterReadingDto> get meterReadings;

  MaintenanceCompletionFindingsDto._();

  factory MaintenanceCompletionFindingsDto([
    void updates(MaintenanceCompletionFindingsDtoBuilder b),
  ]) = _$MaintenanceCompletionFindingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MaintenanceCompletionFindingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MaintenanceCompletionFindingsDto> get serializer =>
      _$MaintenanceCompletionFindingsDtoSerializer();
}

class _$MaintenanceCompletionFindingsDtoSerializer
    implements PrimitiveSerializer<MaintenanceCompletionFindingsDto> {
  @override
  final Iterable<Type> types = const [
    MaintenanceCompletionFindingsDto,
    _$MaintenanceCompletionFindingsDto,
  ];

  @override
  final String wireName = r'MaintenanceCompletionFindingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MaintenanceCompletionFindingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'parts';
    yield serializers.serialize(
      object.parts,
      specifiedType: const FullType(BuiltList, [
        FullType(MaintenanceCompletionPartDto),
      ]),
    );
    yield r'meterReadings';
    yield serializers.serialize(
      object.meterReadings,
      specifiedType: const FullType(BuiltList, [
        FullType(MaintenanceMeterReadingDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MaintenanceCompletionFindingsDto object, {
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
    required MaintenanceCompletionFindingsDtoBuilder result,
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
                      FullType(MaintenanceCompletionPartDto),
                    ]),
                  )
                  as BuiltList<MaintenanceCompletionPartDto>;
          result.parts.replace(valueDes);
          break;
        case r'meterReadings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(MaintenanceMeterReadingDto),
                    ]),
                  )
                  as BuiltList<MaintenanceMeterReadingDto>;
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
  MaintenanceCompletionFindingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MaintenanceCompletionFindingsDtoBuilder();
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
