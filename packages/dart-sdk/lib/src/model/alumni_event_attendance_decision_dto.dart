//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_attendance_decision_dto.g.dart';

/// AlumniEventAttendanceDecisionDto
///
/// Properties:
/// * [intentId] - Stable operation identity
/// * [reservationId]
/// * [guestId]
/// * [decision]
/// * [reason]
/// * [evidenceCheckInId]
/// * [expectedVersion] - CAS: current decision version (0 when none)
@BuiltValue()
abstract class AlumniEventAttendanceDecisionDto
    implements
        Built<
          AlumniEventAttendanceDecisionDto,
          AlumniEventAttendanceDecisionDtoBuilder
        > {
  /// Stable operation identity
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reservation_id')
  String get reservationId;

  @BuiltValueField(wireName: r'guest_id')
  String? get guestId;

  @BuiltValueField(wireName: r'decision')
  AlumniEventAttendanceDecisionDtoDecisionEnum get decision;
  // enum decisionEnum {  ATTENDED,  NO_SHOW,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence_check_in_id')
  String? get evidenceCheckInId;

  /// CAS: current decision version (0 when none)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  AlumniEventAttendanceDecisionDto._();

  factory AlumniEventAttendanceDecisionDto([
    void updates(AlumniEventAttendanceDecisionDtoBuilder b),
  ]) = _$AlumniEventAttendanceDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventAttendanceDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventAttendanceDecisionDto> get serializer =>
      _$AlumniEventAttendanceDecisionDtoSerializer();
}

class _$AlumniEventAttendanceDecisionDtoSerializer
    implements PrimitiveSerializer<AlumniEventAttendanceDecisionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventAttendanceDecisionDto,
    _$AlumniEventAttendanceDecisionDto,
  ];

  @override
  final String wireName = r'AlumniEventAttendanceDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventAttendanceDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reservation_id';
    yield serializers.serialize(
      object.reservationId,
      specifiedType: const FullType(String),
    );
    if (object.guestId != null) {
      yield r'guest_id';
      yield serializers.serialize(
        object.guestId,
        specifiedType: const FullType(String),
      );
    }
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(
        AlumniEventAttendanceDecisionDtoDecisionEnum,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.evidenceCheckInId != null) {
      yield r'evidence_check_in_id';
      yield serializers.serialize(
        object.evidenceCheckInId,
        specifiedType: const FullType(String),
      );
    }
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventAttendanceDecisionDto object, {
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
    required AlumniEventAttendanceDecisionDtoBuilder result,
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
        case r'reservation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservationId = valueDes;
          break;
        case r'guest_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guestId = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniEventAttendanceDecisionDtoDecisionEnum,
                    ),
                  )
                  as AlumniEventAttendanceDecisionDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'evidence_check_in_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceCheckInId = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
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
  AlumniEventAttendanceDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventAttendanceDecisionDtoBuilder();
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

class AlumniEventAttendanceDecisionDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ATTENDED')
  static const AlumniEventAttendanceDecisionDtoDecisionEnum ATTENDED =
      _$alumniEventAttendanceDecisionDtoDecisionEnum_ATTENDED;
  @BuiltValueEnumConst(wireName: r'NO_SHOW')
  static const AlumniEventAttendanceDecisionDtoDecisionEnum NO_SHOW =
      _$alumniEventAttendanceDecisionDtoDecisionEnum_NO_SHOW;

  static Serializer<AlumniEventAttendanceDecisionDtoDecisionEnum>
  get serializer => _$alumniEventAttendanceDecisionDtoDecisionEnumSerializer;

  const AlumniEventAttendanceDecisionDtoDecisionEnum._(String name)
    : super(name);

  static BuiltSet<AlumniEventAttendanceDecisionDtoDecisionEnum> get values =>
      _$alumniEventAttendanceDecisionDtoDecisionEnumValues;
  static AlumniEventAttendanceDecisionDtoDecisionEnum valueOf(String name) =>
      _$alumniEventAttendanceDecisionDtoDecisionEnumValueOf(name);
}
