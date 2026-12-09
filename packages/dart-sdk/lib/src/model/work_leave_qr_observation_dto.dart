//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_qr_observation_dto.g.dart';

/// WorkLeaveQrObservationDto
///
/// Properties:
/// * [intentId]
/// * [staffId]
/// * [direction]
/// * [workDate] - School-local work day
/// * [deviceId]
/// * [qrNonce]
/// * [deviceTime] - Device clock reading; recorded as skew, never trusted
@BuiltValue()
abstract class WorkLeaveQrObservationDto
    implements
        Built<WorkLeaveQrObservationDto, WorkLeaveQrObservationDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'direction')
  WorkLeaveQrObservationDtoDirectionEnum get direction;
  // enum directionEnum {  IN,  OUT,  };

  /// School-local work day
  @BuiltValueField(wireName: r'work_date')
  String get workDate;

  @BuiltValueField(wireName: r'device_id')
  String get deviceId;

  @BuiltValueField(wireName: r'qr_nonce')
  String get qrNonce;

  /// Device clock reading; recorded as skew, never trusted
  @BuiltValueField(wireName: r'device_time')
  String get deviceTime;

  WorkLeaveQrObservationDto._();

  factory WorkLeaveQrObservationDto([
    void updates(WorkLeaveQrObservationDtoBuilder b),
  ]) = _$WorkLeaveQrObservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveQrObservationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveQrObservationDto> get serializer =>
      _$WorkLeaveQrObservationDtoSerializer();
}

class _$WorkLeaveQrObservationDtoSerializer
    implements PrimitiveSerializer<WorkLeaveQrObservationDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveQrObservationDto,
    _$WorkLeaveQrObservationDto,
  ];

  @override
  final String wireName = r'WorkLeaveQrObservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveQrObservationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'direction';
    yield serializers.serialize(
      object.direction,
      specifiedType: const FullType(WorkLeaveQrObservationDtoDirectionEnum),
    );
    yield r'work_date';
    yield serializers.serialize(
      object.workDate,
      specifiedType: const FullType(String),
    );
    yield r'device_id';
    yield serializers.serialize(
      object.deviceId,
      specifiedType: const FullType(String),
    );
    yield r'qr_nonce';
    yield serializers.serialize(
      object.qrNonce,
      specifiedType: const FullType(String),
    );
    yield r'device_time';
    yield serializers.serialize(
      object.deviceTime,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveQrObservationDto object, {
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
    required WorkLeaveQrObservationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'direction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkLeaveQrObservationDtoDirectionEnum,
                    ),
                  )
                  as WorkLeaveQrObservationDtoDirectionEnum;
          result.direction = valueDes;
          break;
        case r'work_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.workDate = valueDes;
          break;
        case r'device_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceId = valueDes;
          break;
        case r'qr_nonce':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.qrNonce = valueDes;
          break;
        case r'device_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceTime = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveQrObservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveQrObservationDtoBuilder();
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

class WorkLeaveQrObservationDtoDirectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'IN')
  static const WorkLeaveQrObservationDtoDirectionEnum IN =
      _$workLeaveQrObservationDtoDirectionEnum_IN;
  @BuiltValueEnumConst(wireName: r'OUT')
  static const WorkLeaveQrObservationDtoDirectionEnum OUT =
      _$workLeaveQrObservationDtoDirectionEnum_OUT;

  static Serializer<WorkLeaveQrObservationDtoDirectionEnum> get serializer =>
      _$workLeaveQrObservationDtoDirectionEnumSerializer;

  const WorkLeaveQrObservationDtoDirectionEnum._(String name) : super(name);

  static BuiltSet<WorkLeaveQrObservationDtoDirectionEnum> get values =>
      _$workLeaveQrObservationDtoDirectionEnumValues;
  static WorkLeaveQrObservationDtoDirectionEnum valueOf(String name) =>
      _$workLeaveQrObservationDtoDirectionEnumValueOf(name);
}
