//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_accrual_dto.g.dart';

/// WorkLeaveAccrualDto
///
/// Properties:
/// * [intentId]
/// * [staffId]
/// * [leaveTypeCode]
/// * [days]
@BuiltValue()
abstract class WorkLeaveAccrualDto
    implements Built<WorkLeaveAccrualDto, WorkLeaveAccrualDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'leave_type_code')
  String get leaveTypeCode;

  @BuiltValueField(wireName: r'days')
  String get days;

  WorkLeaveAccrualDto._();

  factory WorkLeaveAccrualDto([void updates(WorkLeaveAccrualDtoBuilder b)]) =
      _$WorkLeaveAccrualDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveAccrualDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveAccrualDto> get serializer =>
      _$WorkLeaveAccrualDtoSerializer();
}

class _$WorkLeaveAccrualDtoSerializer
    implements PrimitiveSerializer<WorkLeaveAccrualDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveAccrualDto,
    _$WorkLeaveAccrualDto,
  ];

  @override
  final String wireName = r'WorkLeaveAccrualDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveAccrualDto object, {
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
    yield r'leave_type_code';
    yield serializers.serialize(
      object.leaveTypeCode,
      specifiedType: const FullType(String),
    );
    yield r'days';
    yield serializers.serialize(
      object.days,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveAccrualDto object, {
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
    required WorkLeaveAccrualDtoBuilder result,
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
        case r'leave_type_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leaveTypeCode = valueDes;
          break;
        case r'days':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.days = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveAccrualDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveAccrualDtoBuilder();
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
