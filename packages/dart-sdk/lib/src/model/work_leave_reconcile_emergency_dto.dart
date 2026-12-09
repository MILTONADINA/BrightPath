//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_reconcile_emergency_dto.g.dart';

/// WorkLeaveReconcileEmergencyDto
///
/// Properties:
/// * [intentId]
/// * [leaveRequestId]
@BuiltValue()
abstract class WorkLeaveReconcileEmergencyDto
    implements
        Built<
          WorkLeaveReconcileEmergencyDto,
          WorkLeaveReconcileEmergencyDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'leave_request_id')
  String get leaveRequestId;

  WorkLeaveReconcileEmergencyDto._();

  factory WorkLeaveReconcileEmergencyDto([
    void updates(WorkLeaveReconcileEmergencyDtoBuilder b),
  ]) = _$WorkLeaveReconcileEmergencyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveReconcileEmergencyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveReconcileEmergencyDto> get serializer =>
      _$WorkLeaveReconcileEmergencyDtoSerializer();
}

class _$WorkLeaveReconcileEmergencyDtoSerializer
    implements PrimitiveSerializer<WorkLeaveReconcileEmergencyDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveReconcileEmergencyDto,
    _$WorkLeaveReconcileEmergencyDto,
  ];

  @override
  final String wireName = r'WorkLeaveReconcileEmergencyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveReconcileEmergencyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'leave_request_id';
    yield serializers.serialize(
      object.leaveRequestId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveReconcileEmergencyDto object, {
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
    required WorkLeaveReconcileEmergencyDtoBuilder result,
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
        case r'leave_request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leaveRequestId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveReconcileEmergencyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveReconcileEmergencyDtoBuilder();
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
