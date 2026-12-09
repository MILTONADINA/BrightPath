//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/vehicle_blocker_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'vehicle_records_verdict_dto.g.dart';

/// VehicleRecordsVerdictDto
///
/// Properties:
/// * [status]
/// * [label]
/// * [assignable] - False while the records are incomplete: no new assignment
/// * [blockers]
@BuiltValue()
abstract class VehicleRecordsVerdictDto
    implements
        Built<VehicleRecordsVerdictDto, VehicleRecordsVerdictDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  VehicleRecordsVerdictDtoStatusEnum get status;
  // enum statusEnum {  records_complete,  records_incomplete,  };

  @BuiltValueField(wireName: r'label')
  VehicleRecordsVerdictDtoLabelEnum get label;
  // enum labelEnum {  records complete,  records incomplete,  };

  /// False while the records are incomplete: no new assignment
  @BuiltValueField(wireName: r'assignable')
  bool get assignable;

  @BuiltValueField(wireName: r'blockers')
  BuiltList<VehicleBlockerDto> get blockers;

  VehicleRecordsVerdictDto._();

  factory VehicleRecordsVerdictDto([
    void updates(VehicleRecordsVerdictDtoBuilder b),
  ]) = _$VehicleRecordsVerdictDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VehicleRecordsVerdictDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VehicleRecordsVerdictDto> get serializer =>
      _$VehicleRecordsVerdictDtoSerializer();
}

class _$VehicleRecordsVerdictDtoSerializer
    implements PrimitiveSerializer<VehicleRecordsVerdictDto> {
  @override
  final Iterable<Type> types = const [
    VehicleRecordsVerdictDto,
    _$VehicleRecordsVerdictDto,
  ];

  @override
  final String wireName = r'VehicleRecordsVerdictDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VehicleRecordsVerdictDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(VehicleRecordsVerdictDtoStatusEnum),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(VehicleRecordsVerdictDtoLabelEnum),
    );
    yield r'assignable';
    yield serializers.serialize(
      object.assignable,
      specifiedType: const FullType(bool),
    );
    yield r'blockers';
    yield serializers.serialize(
      object.blockers,
      specifiedType: const FullType(BuiltList, [FullType(VehicleBlockerDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    VehicleRecordsVerdictDto object, {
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
    required VehicleRecordsVerdictDtoBuilder result,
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
                    specifiedType: const FullType(
                      VehicleRecordsVerdictDtoStatusEnum,
                    ),
                  )
                  as VehicleRecordsVerdictDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      VehicleRecordsVerdictDtoLabelEnum,
                    ),
                  )
                  as VehicleRecordsVerdictDtoLabelEnum;
          result.label = valueDes;
          break;
        case r'assignable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.assignable = valueDes;
          break;
        case r'blockers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(VehicleBlockerDto),
                    ]),
                  )
                  as BuiltList<VehicleBlockerDto>;
          result.blockers.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VehicleRecordsVerdictDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VehicleRecordsVerdictDtoBuilder();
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

class VehicleRecordsVerdictDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'records_complete')
  static const VehicleRecordsVerdictDtoStatusEnum recordsComplete =
      _$vehicleRecordsVerdictDtoStatusEnum_recordsComplete;
  @BuiltValueEnumConst(wireName: r'records_incomplete')
  static const VehicleRecordsVerdictDtoStatusEnum recordsIncomplete =
      _$vehicleRecordsVerdictDtoStatusEnum_recordsIncomplete;

  static Serializer<VehicleRecordsVerdictDtoStatusEnum> get serializer =>
      _$vehicleRecordsVerdictDtoStatusEnumSerializer;

  const VehicleRecordsVerdictDtoStatusEnum._(String name) : super(name);

  static BuiltSet<VehicleRecordsVerdictDtoStatusEnum> get values =>
      _$vehicleRecordsVerdictDtoStatusEnumValues;
  static VehicleRecordsVerdictDtoStatusEnum valueOf(String name) =>
      _$vehicleRecordsVerdictDtoStatusEnumValueOf(name);
}

class VehicleRecordsVerdictDtoLabelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'records complete')
  static const VehicleRecordsVerdictDtoLabelEnum recordsComplete =
      _$vehicleRecordsVerdictDtoLabelEnum_recordsComplete;
  @BuiltValueEnumConst(wireName: r'records incomplete')
  static const VehicleRecordsVerdictDtoLabelEnum recordsIncomplete =
      _$vehicleRecordsVerdictDtoLabelEnum_recordsIncomplete;

  static Serializer<VehicleRecordsVerdictDtoLabelEnum> get serializer =>
      _$vehicleRecordsVerdictDtoLabelEnumSerializer;

  const VehicleRecordsVerdictDtoLabelEnum._(String name) : super(name);

  static BuiltSet<VehicleRecordsVerdictDtoLabelEnum> get values =>
      _$vehicleRecordsVerdictDtoLabelEnumValues;
  static VehicleRecordsVerdictDtoLabelEnum valueOf(String name) =>
      _$vehicleRecordsVerdictDtoLabelEnumValueOf(name);
}
