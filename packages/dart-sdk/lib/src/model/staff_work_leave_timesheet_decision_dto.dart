//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_timesheet_decision_dto.g.dart';

/// StaffWorkLeaveTimesheetDecisionDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [state]
/// * [correctsVersionId] - Absent on an idempotent replay
@BuiltValue()
abstract class StaffWorkLeaveTimesheetDecisionDto
    implements
        Built<
          StaffWorkLeaveTimesheetDecisionDto,
          StaffWorkLeaveTimesheetDecisionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'state')
  String get state;

  /// Absent on an idempotent replay
  @BuiltValueField(wireName: r'corrects_version_id')
  String? get correctsVersionId;

  StaffWorkLeaveTimesheetDecisionDto._();

  factory StaffWorkLeaveTimesheetDecisionDto([
    void updates(StaffWorkLeaveTimesheetDecisionDtoBuilder b),
  ]) = _$StaffWorkLeaveTimesheetDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveTimesheetDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveTimesheetDecisionDto> get serializer =>
      _$StaffWorkLeaveTimesheetDecisionDtoSerializer();
}

class _$StaffWorkLeaveTimesheetDecisionDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveTimesheetDecisionDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveTimesheetDecisionDto,
    _$StaffWorkLeaveTimesheetDecisionDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveTimesheetDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveTimesheetDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    if (object.correctsVersionId != null) {
      yield r'corrects_version_id';
      yield serializers.serialize(
        object.correctsVersionId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveTimesheetDecisionDto object, {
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
    required StaffWorkLeaveTimesheetDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'corrects_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctsVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeaveTimesheetDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveTimesheetDecisionDtoBuilder();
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
