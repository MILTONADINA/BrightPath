//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_emergency_record_dto.g.dart';

/// WorkLeaveEmergencyRecordDto
///
/// Properties:
/// * [intentId]
/// * [staffId]
/// * [startDate]
/// * [endDate]
@BuiltValue()
abstract class WorkLeaveEmergencyRecordDto
    implements
        Built<WorkLeaveEmergencyRecordDto, WorkLeaveEmergencyRecordDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'start_date')
  String get startDate;

  @BuiltValueField(wireName: r'end_date')
  String get endDate;

  WorkLeaveEmergencyRecordDto._();

  factory WorkLeaveEmergencyRecordDto([
    void updates(WorkLeaveEmergencyRecordDtoBuilder b),
  ]) = _$WorkLeaveEmergencyRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveEmergencyRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveEmergencyRecordDto> get serializer =>
      _$WorkLeaveEmergencyRecordDtoSerializer();
}

class _$WorkLeaveEmergencyRecordDtoSerializer
    implements PrimitiveSerializer<WorkLeaveEmergencyRecordDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveEmergencyRecordDto,
    _$WorkLeaveEmergencyRecordDto,
  ];

  @override
  final String wireName = r'WorkLeaveEmergencyRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveEmergencyRecordDto object, {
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
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(String),
    );
    yield r'end_date';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveEmergencyRecordDto object, {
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
    required WorkLeaveEmergencyRecordDtoBuilder result,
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
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveEmergencyRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveEmergencyRecordDtoBuilder();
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
