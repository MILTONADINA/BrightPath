//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_attendance_dto.g.dart';

/// AlumniEventOpsAttendanceDto
///
/// Properties:
/// * [intentId] - Logical mutation id (replay returns the committed fact)
/// * [organizationId] - Leaf school (ADR-006)
/// * [eventVersion]
/// * [participantId]
/// * [checkInId] - Check-in evidence the decision rests on
/// * [outcome]
/// * [reason]
/// * [expectedVersion] - Current decision version for compare-and-set (0 when none)
@BuiltValue()
abstract class AlumniEventOpsAttendanceDto
    implements
        Built<AlumniEventOpsAttendanceDto, AlumniEventOpsAttendanceDtoBuilder> {
  /// Logical mutation id (replay returns the committed fact)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'event_version')
  num get eventVersion;

  @BuiltValueField(wireName: r'participant_id')
  String get participantId;

  /// Check-in evidence the decision rests on
  @BuiltValueField(wireName: r'check_in_id')
  String get checkInId;

  @BuiltValueField(wireName: r'outcome')
  AlumniEventOpsAttendanceDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  PRESENT,  ABSENT,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Current decision version for compare-and-set (0 when none)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  AlumniEventOpsAttendanceDto._();

  factory AlumniEventOpsAttendanceDto([
    void updates(AlumniEventOpsAttendanceDtoBuilder b),
  ]) = _$AlumniEventOpsAttendanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsAttendanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsAttendanceDto> get serializer =>
      _$AlumniEventOpsAttendanceDtoSerializer();
}

class _$AlumniEventOpsAttendanceDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsAttendanceDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsAttendanceDto,
    _$AlumniEventOpsAttendanceDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsAttendanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsAttendanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'event_version';
    yield serializers.serialize(
      object.eventVersion,
      specifiedType: const FullType(num),
    );
    yield r'participant_id';
    yield serializers.serialize(
      object.participantId,
      specifiedType: const FullType(String),
    );
    yield r'check_in_id';
    yield serializers.serialize(
      object.checkInId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(AlumniEventOpsAttendanceDtoOutcomeEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsAttendanceDto object, {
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
    required AlumniEventOpsAttendanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'event_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.eventVersion = valueDes;
          break;
        case r'participant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.participantId = valueDes;
          break;
        case r'check_in_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.checkInId = valueDes;
          break;
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              AlumniEventOpsAttendanceDtoOutcomeEnum,
            ),
          ) as AlumniEventOpsAttendanceDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsAttendanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsAttendanceDtoBuilder();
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

class AlumniEventOpsAttendanceDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRESENT')
  static const AlumniEventOpsAttendanceDtoOutcomeEnum PRESENT =
      _$alumniEventOpsAttendanceDtoOutcomeEnum_PRESENT;
  @BuiltValueEnumConst(wireName: r'ABSENT')
  static const AlumniEventOpsAttendanceDtoOutcomeEnum ABSENT =
      _$alumniEventOpsAttendanceDtoOutcomeEnum_ABSENT;

  static Serializer<AlumniEventOpsAttendanceDtoOutcomeEnum> get serializer =>
      _$alumniEventOpsAttendanceDtoOutcomeEnumSerializer;

  const AlumniEventOpsAttendanceDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<AlumniEventOpsAttendanceDtoOutcomeEnum> get values =>
      _$alumniEventOpsAttendanceDtoOutcomeEnumValues;
  static AlumniEventOpsAttendanceDtoOutcomeEnum valueOf(String name) =>
      _$alumniEventOpsAttendanceDtoOutcomeEnumValueOf(name);
}
