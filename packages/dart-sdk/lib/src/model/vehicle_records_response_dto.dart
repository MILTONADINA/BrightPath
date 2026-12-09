//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/vehicle_blocker_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'vehicle_records_response_dto.g.dart';

/// VehicleRecordsResponseDto
///
/// Properties:
/// * [vehicleId]
/// * [status]
/// * [label]
/// * [assignable] - False while the records are incomplete: no new assignment
/// * [blockers]
@BuiltValue()
abstract class VehicleRecordsResponseDto
    implements
        Built<VehicleRecordsResponseDto, VehicleRecordsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'vehicleId')
  String get vehicleId;

  @BuiltValueField(wireName: r'status')
  VehicleRecordsResponseDtoStatusEnum get status;
  // enum statusEnum {  records_complete,  records_incomplete,  };

  @BuiltValueField(wireName: r'label')
  VehicleRecordsResponseDtoLabelEnum get label;
  // enum labelEnum {  records complete,  records incomplete,  };

  /// False while the records are incomplete: no new assignment
  @BuiltValueField(wireName: r'assignable')
  bool get assignable;

  @BuiltValueField(wireName: r'blockers')
  BuiltList<VehicleBlockerDto> get blockers;

  VehicleRecordsResponseDto._();

  factory VehicleRecordsResponseDto([
    void updates(VehicleRecordsResponseDtoBuilder b),
  ]) = _$VehicleRecordsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VehicleRecordsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VehicleRecordsResponseDto> get serializer =>
      _$VehicleRecordsResponseDtoSerializer();
}

class _$VehicleRecordsResponseDtoSerializer
    implements PrimitiveSerializer<VehicleRecordsResponseDto> {
  @override
  final Iterable<Type> types = const [
    VehicleRecordsResponseDto,
    _$VehicleRecordsResponseDto,
  ];

  @override
  final String wireName = r'VehicleRecordsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VehicleRecordsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'vehicleId';
    yield serializers.serialize(
      object.vehicleId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(VehicleRecordsResponseDtoStatusEnum),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(VehicleRecordsResponseDtoLabelEnum),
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
    VehicleRecordsResponseDto object, {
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
    required VehicleRecordsResponseDtoBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      VehicleRecordsResponseDtoStatusEnum,
                    ),
                  )
                  as VehicleRecordsResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      VehicleRecordsResponseDtoLabelEnum,
                    ),
                  )
                  as VehicleRecordsResponseDtoLabelEnum;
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
  VehicleRecordsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VehicleRecordsResponseDtoBuilder();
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

class VehicleRecordsResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'records_complete')
  static const VehicleRecordsResponseDtoStatusEnum recordsComplete =
      _$vehicleRecordsResponseDtoStatusEnum_recordsComplete;
  @BuiltValueEnumConst(wireName: r'records_incomplete')
  static const VehicleRecordsResponseDtoStatusEnum recordsIncomplete =
      _$vehicleRecordsResponseDtoStatusEnum_recordsIncomplete;

  static Serializer<VehicleRecordsResponseDtoStatusEnum> get serializer =>
      _$vehicleRecordsResponseDtoStatusEnumSerializer;

  const VehicleRecordsResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<VehicleRecordsResponseDtoStatusEnum> get values =>
      _$vehicleRecordsResponseDtoStatusEnumValues;
  static VehicleRecordsResponseDtoStatusEnum valueOf(String name) =>
      _$vehicleRecordsResponseDtoStatusEnumValueOf(name);
}

class VehicleRecordsResponseDtoLabelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'records complete')
  static const VehicleRecordsResponseDtoLabelEnum recordsComplete =
      _$vehicleRecordsResponseDtoLabelEnum_recordsComplete;
  @BuiltValueEnumConst(wireName: r'records incomplete')
  static const VehicleRecordsResponseDtoLabelEnum recordsIncomplete =
      _$vehicleRecordsResponseDtoLabelEnum_recordsIncomplete;

  static Serializer<VehicleRecordsResponseDtoLabelEnum> get serializer =>
      _$vehicleRecordsResponseDtoLabelEnumSerializer;

  const VehicleRecordsResponseDtoLabelEnum._(String name) : super(name);

  static BuiltSet<VehicleRecordsResponseDtoLabelEnum> get values =>
      _$vehicleRecordsResponseDtoLabelEnumValues;
  static VehicleRecordsResponseDtoLabelEnum valueOf(String name) =>
      _$vehicleRecordsResponseDtoLabelEnumValueOf(name);
}
