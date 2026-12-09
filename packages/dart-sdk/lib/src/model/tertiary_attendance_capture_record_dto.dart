//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_capture_record_dto.g.dart';

/// TertiaryAttendanceCaptureRecordDto
///
/// Properties:
/// * [organizationId] - ADR-006 leaf school of the session
/// * [learnerId]
/// * [state]
/// * [baseVersion] - Aggregate base version the lecturer saw
/// * [rosterVersion] - Roster version stamped on the opened roster
/// * [policyVersion] - Attendance policy version stamped on the roster
/// * [capturedAt] - Device-claimed capture instant; provenance only. Receipt time is server-set and must not be sent.
/// * [receivedAt] - MUST be absent. Receipt time is server-set; any value is rejected (client_receipt_time).
/// * [intentId]
@BuiltValue()
abstract class TertiaryAttendanceCaptureRecordDto
    implements
        Built<
          TertiaryAttendanceCaptureRecordDto,
          TertiaryAttendanceCaptureRecordDtoBuilder
        > {
  /// ADR-006 leaf school of the session
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'state')
  TertiaryAttendanceCaptureRecordDtoStateEnum get state;
  // enum stateEnum {  present,  absent,  late,  excused,  };

  /// Aggregate base version the lecturer saw
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Roster version stamped on the opened roster
  @BuiltValueField(wireName: r'roster_version')
  num get rosterVersion;

  /// Attendance policy version stamped on the roster
  @BuiltValueField(wireName: r'policy_version')
  num get policyVersion;

  /// Device-claimed capture instant; provenance only. Receipt time is server-set and must not be sent.
  @BuiltValueField(wireName: r'captured_at')
  DateTime get capturedAt;

  /// MUST be absent. Receipt time is server-set; any value is rejected (client_receipt_time).
  @Deprecated('receivedAt has been deprecated')
  @BuiltValueField(wireName: r'received_at')
  String? get receivedAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TertiaryAttendanceCaptureRecordDto._();

  factory TertiaryAttendanceCaptureRecordDto([
    void updates(TertiaryAttendanceCaptureRecordDtoBuilder b),
  ]) = _$TertiaryAttendanceCaptureRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceCaptureRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceCaptureRecordDto> get serializer =>
      _$TertiaryAttendanceCaptureRecordDtoSerializer();
}

class _$TertiaryAttendanceCaptureRecordDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceCaptureRecordDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceCaptureRecordDto,
    _$TertiaryAttendanceCaptureRecordDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceCaptureRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceCaptureRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        TertiaryAttendanceCaptureRecordDtoStateEnum,
      ),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'roster_version';
    yield serializers.serialize(
      object.rosterVersion,
      specifiedType: const FullType(num),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(num),
    );
    yield r'captured_at';
    yield serializers.serialize(
      object.capturedAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.receivedAt != null) {
      yield r'received_at';
      yield serializers.serialize(
        object.receivedAt,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceCaptureRecordDto object, {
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
    required TertiaryAttendanceCaptureRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceCaptureRecordDtoStateEnum,
                    ),
                  )
                  as TertiaryAttendanceCaptureRecordDtoStateEnum;
          result.state = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'roster_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rosterVersion = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.policyVersion = valueDes;
          break;
        case r'captured_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.capturedAt = valueDes;
          break;
        case r'received_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receivedAt = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceCaptureRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceCaptureRecordDtoBuilder();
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

class TertiaryAttendanceCaptureRecordDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'present')
  static const TertiaryAttendanceCaptureRecordDtoStateEnum present =
      _$tertiaryAttendanceCaptureRecordDtoStateEnum_present;
  @BuiltValueEnumConst(wireName: r'absent')
  static const TertiaryAttendanceCaptureRecordDtoStateEnum absent =
      _$tertiaryAttendanceCaptureRecordDtoStateEnum_absent;
  @BuiltValueEnumConst(wireName: r'late')
  static const TertiaryAttendanceCaptureRecordDtoStateEnum late_ =
      _$tertiaryAttendanceCaptureRecordDtoStateEnum_late_;
  @BuiltValueEnumConst(wireName: r'excused')
  static const TertiaryAttendanceCaptureRecordDtoStateEnum excused =
      _$tertiaryAttendanceCaptureRecordDtoStateEnum_excused;

  static Serializer<TertiaryAttendanceCaptureRecordDtoStateEnum>
  get serializer => _$tertiaryAttendanceCaptureRecordDtoStateEnumSerializer;

  const TertiaryAttendanceCaptureRecordDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceCaptureRecordDtoStateEnum> get values =>
      _$tertiaryAttendanceCaptureRecordDtoStateEnumValues;
  static TertiaryAttendanceCaptureRecordDtoStateEnum valueOf(String name) =>
      _$tertiaryAttendanceCaptureRecordDtoStateEnumValueOf(name);
}
