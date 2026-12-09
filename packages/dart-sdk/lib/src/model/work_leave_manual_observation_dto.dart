//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_manual_observation_dto.g.dart';

/// WorkLeaveManualObservationDto
///
/// Properties:
/// * [intentId]
/// * [staffId]
/// * [direction]
/// * [workDate] - School-local work day
/// * [observedAt] - Instant the entry asserts
/// * [uncertaintySeconds] - Uncertainty of observed_at in seconds
/// * [entryReason] - Source of the manual entry (e.g. paper register)
/// * [correctsId] - Observation this entry corrects
@BuiltValue()
abstract class WorkLeaveManualObservationDto
    implements
        Built<
          WorkLeaveManualObservationDto,
          WorkLeaveManualObservationDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'direction')
  WorkLeaveManualObservationDtoDirectionEnum get direction;
  // enum directionEnum {  IN,  OUT,  };

  /// School-local work day
  @BuiltValueField(wireName: r'work_date')
  String get workDate;

  /// Instant the entry asserts
  @BuiltValueField(wireName: r'observed_at')
  String get observedAt;

  /// Uncertainty of observed_at in seconds
  @BuiltValueField(wireName: r'uncertainty_seconds')
  num get uncertaintySeconds;

  /// Source of the manual entry (e.g. paper register)
  @BuiltValueField(wireName: r'entry_reason')
  String get entryReason;

  /// Observation this entry corrects
  @BuiltValueField(wireName: r'corrects_id')
  String? get correctsId;

  WorkLeaveManualObservationDto._();

  factory WorkLeaveManualObservationDto([
    void updates(WorkLeaveManualObservationDtoBuilder b),
  ]) = _$WorkLeaveManualObservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveManualObservationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveManualObservationDto> get serializer =>
      _$WorkLeaveManualObservationDtoSerializer();
}

class _$WorkLeaveManualObservationDtoSerializer
    implements PrimitiveSerializer<WorkLeaveManualObservationDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveManualObservationDto,
    _$WorkLeaveManualObservationDto,
  ];

  @override
  final String wireName = r'WorkLeaveManualObservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveManualObservationDto object, {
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
      specifiedType: const FullType(WorkLeaveManualObservationDtoDirectionEnum),
    );
    yield r'work_date';
    yield serializers.serialize(
      object.workDate,
      specifiedType: const FullType(String),
    );
    yield r'observed_at';
    yield serializers.serialize(
      object.observedAt,
      specifiedType: const FullType(String),
    );
    yield r'uncertainty_seconds';
    yield serializers.serialize(
      object.uncertaintySeconds,
      specifiedType: const FullType(num),
    );
    yield r'entry_reason';
    yield serializers.serialize(
      object.entryReason,
      specifiedType: const FullType(String),
    );
    if (object.correctsId != null) {
      yield r'corrects_id';
      yield serializers.serialize(
        object.correctsId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveManualObservationDto object, {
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
    required WorkLeaveManualObservationDtoBuilder result,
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
                      WorkLeaveManualObservationDtoDirectionEnum,
                    ),
                  )
                  as WorkLeaveManualObservationDtoDirectionEnum;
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
        case r'observed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.observedAt = valueDes;
          break;
        case r'uncertainty_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.uncertaintySeconds = valueDes;
          break;
        case r'entry_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entryReason = valueDes;
          break;
        case r'corrects_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctsId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveManualObservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveManualObservationDtoBuilder();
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

class WorkLeaveManualObservationDtoDirectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'IN')
  static const WorkLeaveManualObservationDtoDirectionEnum IN =
      _$workLeaveManualObservationDtoDirectionEnum_IN;
  @BuiltValueEnumConst(wireName: r'OUT')
  static const WorkLeaveManualObservationDtoDirectionEnum OUT =
      _$workLeaveManualObservationDtoDirectionEnum_OUT;

  static Serializer<WorkLeaveManualObservationDtoDirectionEnum>
  get serializer => _$workLeaveManualObservationDtoDirectionEnumSerializer;

  const WorkLeaveManualObservationDtoDirectionEnum._(String name) : super(name);

  static BuiltSet<WorkLeaveManualObservationDtoDirectionEnum> get values =>
      _$workLeaveManualObservationDtoDirectionEnumValues;
  static WorkLeaveManualObservationDtoDirectionEnum valueOf(String name) =>
      _$workLeaveManualObservationDtoDirectionEnumValueOf(name);
}
