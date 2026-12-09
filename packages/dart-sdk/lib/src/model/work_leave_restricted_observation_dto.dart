//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_restricted_observation_dto.g.dart';

/// WorkLeaveRestrictedObservationDto
///
/// Properties:
/// * [intentId]
/// * [staffId]
/// * [direction]
/// * [workDate] - School-local work day
@BuiltValue()
abstract class WorkLeaveRestrictedObservationDto
    implements
        Built<
          WorkLeaveRestrictedObservationDto,
          WorkLeaveRestrictedObservationDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'direction')
  WorkLeaveRestrictedObservationDtoDirectionEnum get direction;
  // enum directionEnum {  IN,  OUT,  };

  /// School-local work day
  @BuiltValueField(wireName: r'work_date')
  String get workDate;

  WorkLeaveRestrictedObservationDto._();

  factory WorkLeaveRestrictedObservationDto([
    void updates(WorkLeaveRestrictedObservationDtoBuilder b),
  ]) = _$WorkLeaveRestrictedObservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveRestrictedObservationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveRestrictedObservationDto> get serializer =>
      _$WorkLeaveRestrictedObservationDtoSerializer();
}

class _$WorkLeaveRestrictedObservationDtoSerializer
    implements PrimitiveSerializer<WorkLeaveRestrictedObservationDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveRestrictedObservationDto,
    _$WorkLeaveRestrictedObservationDto,
  ];

  @override
  final String wireName = r'WorkLeaveRestrictedObservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveRestrictedObservationDto object, {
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
      specifiedType: const FullType(
        WorkLeaveRestrictedObservationDtoDirectionEnum,
      ),
    );
    yield r'work_date';
    yield serializers.serialize(
      object.workDate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveRestrictedObservationDto object, {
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
    required WorkLeaveRestrictedObservationDtoBuilder result,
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
                      WorkLeaveRestrictedObservationDtoDirectionEnum,
                    ),
                  )
                  as WorkLeaveRestrictedObservationDtoDirectionEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveRestrictedObservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveRestrictedObservationDtoBuilder();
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

class WorkLeaveRestrictedObservationDtoDirectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'IN')
  static const WorkLeaveRestrictedObservationDtoDirectionEnum IN =
      _$workLeaveRestrictedObservationDtoDirectionEnum_IN;
  @BuiltValueEnumConst(wireName: r'OUT')
  static const WorkLeaveRestrictedObservationDtoDirectionEnum OUT =
      _$workLeaveRestrictedObservationDtoDirectionEnum_OUT;

  static Serializer<WorkLeaveRestrictedObservationDtoDirectionEnum>
  get serializer => _$workLeaveRestrictedObservationDtoDirectionEnumSerializer;

  const WorkLeaveRestrictedObservationDtoDirectionEnum._(String name)
    : super(name);

  static BuiltSet<WorkLeaveRestrictedObservationDtoDirectionEnum> get values =>
      _$workLeaveRestrictedObservationDtoDirectionEnumValues;
  static WorkLeaveRestrictedObservationDtoDirectionEnum valueOf(String name) =>
      _$workLeaveRestrictedObservationDtoDirectionEnumValueOf(name);
}
