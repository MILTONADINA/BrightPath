//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_draft_session_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_session_batch_draft_dto.g.dart';

/// TertiaryAttendanceSessionBatchDraftDto
///
/// Properties:
/// * [intentId] - Client intent bound to the Idempotency-Key
/// * [organizationId] - ADR-006 school leaf
/// * [offeringId]
/// * [periodId]
/// * [timetableVersion] - Timetable version the batch was drafted from
/// * [sessions]
@BuiltValue()
abstract class TertiaryAttendanceSessionBatchDraftDto
    implements
        Built<
          TertiaryAttendanceSessionBatchDraftDto,
          TertiaryAttendanceSessionBatchDraftDtoBuilder
        > {
  /// Client intent bound to the Idempotency-Key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// ADR-006 school leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  /// Timetable version the batch was drafted from
  @BuiltValueField(wireName: r'timetable_version')
  num get timetableVersion;

  @BuiltValueField(wireName: r'sessions')
  BuiltList<TertiaryAttendanceDraftSessionDto> get sessions;

  TertiaryAttendanceSessionBatchDraftDto._();

  factory TertiaryAttendanceSessionBatchDraftDto([
    void updates(TertiaryAttendanceSessionBatchDraftDtoBuilder b),
  ]) = _$TertiaryAttendanceSessionBatchDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceSessionBatchDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceSessionBatchDraftDto> get serializer =>
      _$TertiaryAttendanceSessionBatchDraftDtoSerializer();
}

class _$TertiaryAttendanceSessionBatchDraftDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceSessionBatchDraftDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceSessionBatchDraftDto,
    _$TertiaryAttendanceSessionBatchDraftDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceSessionBatchDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceSessionBatchDraftDto object, {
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
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
      specifiedType: const FullType(String),
    );
    yield r'timetable_version';
    yield serializers.serialize(
      object.timetableVersion,
      specifiedType: const FullType(num),
    );
    yield r'sessions';
    yield serializers.serialize(
      object.sessions,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryAttendanceDraftSessionDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceSessionBatchDraftDto object, {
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
    required TertiaryAttendanceSessionBatchDraftDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodId = valueDes;
          break;
        case r'timetable_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.timetableVersion = valueDes;
          break;
        case r'sessions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryAttendanceDraftSessionDto),
                    ]),
                  )
                  as BuiltList<TertiaryAttendanceDraftSessionDto>;
          result.sessions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceSessionBatchDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceSessionBatchDraftDtoBuilder();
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
