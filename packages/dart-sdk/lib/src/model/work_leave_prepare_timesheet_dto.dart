//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_prepare_timesheet_dto.g.dart';

/// WorkLeavePrepareTimesheetDto
///
/// Properties:
/// * [intentId]
/// * [staffId]
/// * [periodStart]
/// * [periodEnd] - At most 31 days after period_start
@BuiltValue()
abstract class WorkLeavePrepareTimesheetDto
    implements
        Built<
          WorkLeavePrepareTimesheetDto,
          WorkLeavePrepareTimesheetDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'period_start')
  String get periodStart;

  /// At most 31 days after period_start
  @BuiltValueField(wireName: r'period_end')
  String get periodEnd;

  WorkLeavePrepareTimesheetDto._();

  factory WorkLeavePrepareTimesheetDto([
    void updates(WorkLeavePrepareTimesheetDtoBuilder b),
  ]) = _$WorkLeavePrepareTimesheetDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeavePrepareTimesheetDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeavePrepareTimesheetDto> get serializer =>
      _$WorkLeavePrepareTimesheetDtoSerializer();
}

class _$WorkLeavePrepareTimesheetDtoSerializer
    implements PrimitiveSerializer<WorkLeavePrepareTimesheetDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeavePrepareTimesheetDto,
    _$WorkLeavePrepareTimesheetDto,
  ];

  @override
  final String wireName = r'WorkLeavePrepareTimesheetDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeavePrepareTimesheetDto object, {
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
    yield r'period_start';
    yield serializers.serialize(
      object.periodStart,
      specifiedType: const FullType(String),
    );
    yield r'period_end';
    yield serializers.serialize(
      object.periodEnd,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeavePrepareTimesheetDto object, {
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
    required WorkLeavePrepareTimesheetDtoBuilder result,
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
        case r'period_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodStart = valueDes;
          break;
        case r'period_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodEnd = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeavePrepareTimesheetDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeavePrepareTimesheetDtoBuilder();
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
