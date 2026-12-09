//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_attendance_capture_remark_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_capture_time_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_capture_record_result_dto.g.dart';

/// TertiaryAttendanceCaptureRecordResultDto
///
/// Properties:
/// * [recordId]
/// * [sessionId]
/// * [learnerId]
/// * [state]
/// * [version] - Record version (corrections append)
/// * [aggregateBaseVersion] - Aggregate base version after this write
/// * [rosterVersion]
/// * [policyVersion]
/// * [intentId]
/// * [decidedBy] - Attributable decider of this version
/// * [supersedesVersion] - Version this one supersedes
/// * [correctionReason]
/// * [captureTime]
/// * [remark] - Null when absent or when the viewer may not read its purpose class
@BuiltValue()
abstract class TertiaryAttendanceCaptureRecordResultDto
    implements
        Built<
          TertiaryAttendanceCaptureRecordResultDto,
          TertiaryAttendanceCaptureRecordResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'record_id')
  String get recordId;

  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'state')
  TertiaryAttendanceCaptureRecordResultDtoStateEnum get state;
  // enum stateEnum {  unmarked,  present,  absent,  late,  excused,  };

  /// Record version (corrections append)
  @BuiltValueField(wireName: r'version')
  num get version;

  /// Aggregate base version after this write
  @BuiltValueField(wireName: r'aggregate_base_version')
  num get aggregateBaseVersion;

  @BuiltValueField(wireName: r'roster_version')
  num get rosterVersion;

  @BuiltValueField(wireName: r'policy_version')
  num get policyVersion;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Attributable decider of this version
  @BuiltValueField(wireName: r'decided_by')
  String get decidedBy;

  /// Version this one supersedes
  @BuiltValueField(wireName: r'supersedes_version')
  num? get supersedesVersion;

  @BuiltValueField(wireName: r'correction_reason')
  String? get correctionReason;

  @BuiltValueField(wireName: r'capture_time')
  TertiaryAttendanceCaptureTimeDto get captureTime;

  /// Null when absent or when the viewer may not read its purpose class
  @BuiltValueField(wireName: r'remark')
  TertiaryAttendanceCaptureRemarkViewDto? get remark;

  TertiaryAttendanceCaptureRecordResultDto._();

  factory TertiaryAttendanceCaptureRecordResultDto([
    void updates(TertiaryAttendanceCaptureRecordResultDtoBuilder b),
  ]) = _$TertiaryAttendanceCaptureRecordResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceCaptureRecordResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceCaptureRecordResultDto> get serializer =>
      _$TertiaryAttendanceCaptureRecordResultDtoSerializer();
}

class _$TertiaryAttendanceCaptureRecordResultDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceCaptureRecordResultDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceCaptureRecordResultDto,
    _$TertiaryAttendanceCaptureRecordResultDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceCaptureRecordResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceCaptureRecordResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'record_id';
    yield serializers.serialize(
      object.recordId,
      specifiedType: const FullType(String),
    );
    yield r'session_id';
    yield serializers.serialize(
      object.sessionId,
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
        TertiaryAttendanceCaptureRecordResultDtoStateEnum,
      ),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'aggregate_base_version';
    yield serializers.serialize(
      object.aggregateBaseVersion,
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
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decided_by';
    yield serializers.serialize(
      object.decidedBy,
      specifiedType: const FullType(String),
    );
    yield r'supersedes_version';
    yield object.supersedesVersion == null
        ? null
        : serializers.serialize(
            object.supersedesVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'correction_reason';
    yield object.correctionReason == null
        ? null
        : serializers.serialize(
            object.correctionReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'capture_time';
    yield serializers.serialize(
      object.captureTime,
      specifiedType: const FullType(TertiaryAttendanceCaptureTimeDto),
    );
    yield r'remark';
    yield object.remark == null
        ? null
        : serializers.serialize(
            object.remark,
            specifiedType: const FullType.nullable(
              TertiaryAttendanceCaptureRemarkViewDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceCaptureRecordResultDto object, {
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
    required TertiaryAttendanceCaptureRecordResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'record_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordId = valueDes;
          break;
        case r'session_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionId = valueDes;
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
                      TertiaryAttendanceCaptureRecordResultDtoStateEnum,
                    ),
                  )
                  as TertiaryAttendanceCaptureRecordResultDtoStateEnum;
          result.state = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'aggregate_base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.aggregateBaseVersion = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'decided_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decidedBy = valueDes;
          break;
        case r'supersedes_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.supersedesVersion = valueDes;
          break;
        case r'correction_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctionReason = valueDes;
          break;
        case r'capture_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceCaptureTimeDto,
                    ),
                  )
                  as TertiaryAttendanceCaptureTimeDto;
          result.captureTime.replace(valueDes);
          break;
        case r'remark':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TertiaryAttendanceCaptureRemarkViewDto,
                    ),
                  )
                  as TertiaryAttendanceCaptureRemarkViewDto?;
          if (valueDes == null) continue;
          result.remark.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceCaptureRecordResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceCaptureRecordResultDtoBuilder();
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

class TertiaryAttendanceCaptureRecordResultDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'unmarked')
  static const TertiaryAttendanceCaptureRecordResultDtoStateEnum unmarked =
      _$tertiaryAttendanceCaptureRecordResultDtoStateEnum_unmarked;
  @BuiltValueEnumConst(wireName: r'present')
  static const TertiaryAttendanceCaptureRecordResultDtoStateEnum present =
      _$tertiaryAttendanceCaptureRecordResultDtoStateEnum_present;
  @BuiltValueEnumConst(wireName: r'absent')
  static const TertiaryAttendanceCaptureRecordResultDtoStateEnum absent =
      _$tertiaryAttendanceCaptureRecordResultDtoStateEnum_absent;
  @BuiltValueEnumConst(wireName: r'late')
  static const TertiaryAttendanceCaptureRecordResultDtoStateEnum late_ =
      _$tertiaryAttendanceCaptureRecordResultDtoStateEnum_late_;
  @BuiltValueEnumConst(wireName: r'excused')
  static const TertiaryAttendanceCaptureRecordResultDtoStateEnum excused =
      _$tertiaryAttendanceCaptureRecordResultDtoStateEnum_excused;

  static Serializer<TertiaryAttendanceCaptureRecordResultDtoStateEnum>
  get serializer =>
      _$tertiaryAttendanceCaptureRecordResultDtoStateEnumSerializer;

  const TertiaryAttendanceCaptureRecordResultDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceCaptureRecordResultDtoStateEnum>
  get values => _$tertiaryAttendanceCaptureRecordResultDtoStateEnumValues;
  static TertiaryAttendanceCaptureRecordResultDtoStateEnum valueOf(
    String name,
  ) => _$tertiaryAttendanceCaptureRecordResultDtoStateEnumValueOf(name);
}
