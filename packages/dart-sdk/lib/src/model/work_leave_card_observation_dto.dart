//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_card_observation_dto.g.dart';

/// WorkLeaveCardObservationDto
///
/// Properties:
/// * [intentId]
/// * [staffId]
/// * [direction]
/// * [workDate] - School-local work day
/// * [cardRef]
/// * [readId]
/// * [deviceTime]
@BuiltValue()
abstract class WorkLeaveCardObservationDto
    implements
        Built<WorkLeaveCardObservationDto, WorkLeaveCardObservationDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'direction')
  WorkLeaveCardObservationDtoDirectionEnum get direction;
  // enum directionEnum {  IN,  OUT,  };

  /// School-local work day
  @BuiltValueField(wireName: r'work_date')
  String get workDate;

  @BuiltValueField(wireName: r'card_ref')
  String get cardRef;

  @BuiltValueField(wireName: r'read_id')
  String get readId;

  @BuiltValueField(wireName: r'device_time')
  String get deviceTime;

  WorkLeaveCardObservationDto._();

  factory WorkLeaveCardObservationDto([
    void updates(WorkLeaveCardObservationDtoBuilder b),
  ]) = _$WorkLeaveCardObservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveCardObservationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveCardObservationDto> get serializer =>
      _$WorkLeaveCardObservationDtoSerializer();
}

class _$WorkLeaveCardObservationDtoSerializer
    implements PrimitiveSerializer<WorkLeaveCardObservationDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveCardObservationDto,
    _$WorkLeaveCardObservationDto,
  ];

  @override
  final String wireName = r'WorkLeaveCardObservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveCardObservationDto object, {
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
      specifiedType: const FullType(WorkLeaveCardObservationDtoDirectionEnum),
    );
    yield r'work_date';
    yield serializers.serialize(
      object.workDate,
      specifiedType: const FullType(String),
    );
    yield r'card_ref';
    yield serializers.serialize(
      object.cardRef,
      specifiedType: const FullType(String),
    );
    yield r'read_id';
    yield serializers.serialize(
      object.readId,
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
    WorkLeaveCardObservationDto object, {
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
    required WorkLeaveCardObservationDtoBuilder result,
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
                      WorkLeaveCardObservationDtoDirectionEnum,
                    ),
                  )
                  as WorkLeaveCardObservationDtoDirectionEnum;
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
        case r'card_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cardRef = valueDes;
          break;
        case r'read_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.readId = valueDes;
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
  WorkLeaveCardObservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveCardObservationDtoBuilder();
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

class WorkLeaveCardObservationDtoDirectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'IN')
  static const WorkLeaveCardObservationDtoDirectionEnum IN =
      _$workLeaveCardObservationDtoDirectionEnum_IN;
  @BuiltValueEnumConst(wireName: r'OUT')
  static const WorkLeaveCardObservationDtoDirectionEnum OUT =
      _$workLeaveCardObservationDtoDirectionEnum_OUT;

  static Serializer<WorkLeaveCardObservationDtoDirectionEnum> get serializer =>
      _$workLeaveCardObservationDtoDirectionEnumSerializer;

  const WorkLeaveCardObservationDtoDirectionEnum._(String name) : super(name);

  static BuiltSet<WorkLeaveCardObservationDtoDirectionEnum> get values =>
      _$workLeaveCardObservationDtoDirectionEnumValues;
  static WorkLeaveCardObservationDtoDirectionEnum valueOf(String name) =>
      _$workLeaveCardObservationDtoDirectionEnumValueOf(name);
}
