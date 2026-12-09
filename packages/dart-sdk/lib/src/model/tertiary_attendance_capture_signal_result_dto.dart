//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_capture_time_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_capture_signal_result_dto.g.dart';

/// TertiaryAttendanceCaptureSignalResultDto
///
/// Properties:
/// * [signalId]
/// * [sessionId]
/// * [learnerId]
/// * [method]
/// * [outcome]
/// * [rejectionReason] - Plain reason class when not accepted
/// * [decisionWritten] - A signal never writes the attendance decision
/// * [learnerDecision] - Learner decision after intake (unchanged by the signal); null when off-roster
/// * [captureTime]
@BuiltValue()
abstract class TertiaryAttendanceCaptureSignalResultDto
    implements
        Built<
          TertiaryAttendanceCaptureSignalResultDto,
          TertiaryAttendanceCaptureSignalResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'signal_id')
  String get signalId;

  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'method')
  TertiaryAttendanceCaptureSignalResultDtoMethodEnum get method;
  // enum methodEnum {  manual,  qr,  nfc,  biometric,  };

  @BuiltValueField(wireName: r'outcome')
  TertiaryAttendanceCaptureSignalResultDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  ACCEPTED_AS_EVIDENCE,  REJECTED,  QUARANTINED,  };

  /// Plain reason class when not accepted
  @BuiltValueField(wireName: r'rejection_reason')
  String? get rejectionReason;

  /// A signal never writes the attendance decision
  @BuiltValueField(wireName: r'decision_written')
  bool get decisionWritten;

  /// Learner decision after intake (unchanged by the signal); null when off-roster
  @BuiltValueField(wireName: r'learner_decision')
  TertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum?
  get learnerDecision;
  // enum learnerDecisionEnum {  unmarked,  present,  absent,  late,  excused,  };

  @BuiltValueField(wireName: r'capture_time')
  TertiaryAttendanceCaptureTimeDto get captureTime;

  TertiaryAttendanceCaptureSignalResultDto._();

  factory TertiaryAttendanceCaptureSignalResultDto([
    void updates(TertiaryAttendanceCaptureSignalResultDtoBuilder b),
  ]) = _$TertiaryAttendanceCaptureSignalResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceCaptureSignalResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceCaptureSignalResultDto> get serializer =>
      _$TertiaryAttendanceCaptureSignalResultDtoSerializer();
}

class _$TertiaryAttendanceCaptureSignalResultDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceCaptureSignalResultDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceCaptureSignalResultDto,
    _$TertiaryAttendanceCaptureSignalResultDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceCaptureSignalResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceCaptureSignalResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'signal_id';
    yield serializers.serialize(
      object.signalId,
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
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType: const FullType(
        TertiaryAttendanceCaptureSignalResultDtoMethodEnum,
      ),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        TertiaryAttendanceCaptureSignalResultDtoOutcomeEnum,
      ),
    );
    yield r'rejection_reason';
    yield object.rejectionReason == null
        ? null
        : serializers.serialize(
            object.rejectionReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'decision_written';
    yield serializers.serialize(
      object.decisionWritten,
      specifiedType: const FullType(bool),
    );
    yield r'learner_decision';
    yield object.learnerDecision == null
        ? null
        : serializers.serialize(
            object.learnerDecision,
            specifiedType: const FullType.nullable(
              TertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum,
            ),
          );
    yield r'capture_time';
    yield serializers.serialize(
      object.captureTime,
      specifiedType: const FullType(TertiaryAttendanceCaptureTimeDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceCaptureSignalResultDto object, {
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
    required TertiaryAttendanceCaptureSignalResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'signal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signalId = valueDes;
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
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceCaptureSignalResultDtoMethodEnum,
                    ),
                  )
                  as TertiaryAttendanceCaptureSignalResultDtoMethodEnum;
          result.method = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceCaptureSignalResultDtoOutcomeEnum,
                    ),
                  )
                  as TertiaryAttendanceCaptureSignalResultDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'rejection_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.rejectionReason = valueDes;
          break;
        case r'decision_written':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.decisionWritten = valueDes;
          break;
        case r'learner_decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum,
                    ),
                  )
                  as TertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum?;
          if (valueDes == null) continue;
          result.learnerDecision = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceCaptureSignalResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceCaptureSignalResultDtoBuilder();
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

class TertiaryAttendanceCaptureSignalResultDtoMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'manual')
  static const TertiaryAttendanceCaptureSignalResultDtoMethodEnum manual =
      _$tertiaryAttendanceCaptureSignalResultDtoMethodEnum_manual;
  @BuiltValueEnumConst(wireName: r'qr')
  static const TertiaryAttendanceCaptureSignalResultDtoMethodEnum qr =
      _$tertiaryAttendanceCaptureSignalResultDtoMethodEnum_qr;
  @BuiltValueEnumConst(wireName: r'nfc')
  static const TertiaryAttendanceCaptureSignalResultDtoMethodEnum nfc =
      _$tertiaryAttendanceCaptureSignalResultDtoMethodEnum_nfc;
  @BuiltValueEnumConst(wireName: r'biometric')
  static const TertiaryAttendanceCaptureSignalResultDtoMethodEnum biometric =
      _$tertiaryAttendanceCaptureSignalResultDtoMethodEnum_biometric;

  static Serializer<TertiaryAttendanceCaptureSignalResultDtoMethodEnum>
  get serializer =>
      _$tertiaryAttendanceCaptureSignalResultDtoMethodEnumSerializer;

  const TertiaryAttendanceCaptureSignalResultDtoMethodEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceCaptureSignalResultDtoMethodEnum>
  get values => _$tertiaryAttendanceCaptureSignalResultDtoMethodEnumValues;
  static TertiaryAttendanceCaptureSignalResultDtoMethodEnum valueOf(
    String name,
  ) => _$tertiaryAttendanceCaptureSignalResultDtoMethodEnumValueOf(name);
}

class TertiaryAttendanceCaptureSignalResultDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCEPTED_AS_EVIDENCE')
  static const TertiaryAttendanceCaptureSignalResultDtoOutcomeEnum
  ACCEPTED_AS_EVIDENCE =
      _$tertiaryAttendanceCaptureSignalResultDtoOutcomeEnum_ACCEPTED_AS_EVIDENCE;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const TertiaryAttendanceCaptureSignalResultDtoOutcomeEnum REJECTED =
      _$tertiaryAttendanceCaptureSignalResultDtoOutcomeEnum_REJECTED;
  @BuiltValueEnumConst(wireName: r'QUARANTINED')
  static const TertiaryAttendanceCaptureSignalResultDtoOutcomeEnum QUARANTINED =
      _$tertiaryAttendanceCaptureSignalResultDtoOutcomeEnum_QUARANTINED;

  static Serializer<TertiaryAttendanceCaptureSignalResultDtoOutcomeEnum>
  get serializer =>
      _$tertiaryAttendanceCaptureSignalResultDtoOutcomeEnumSerializer;

  const TertiaryAttendanceCaptureSignalResultDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceCaptureSignalResultDtoOutcomeEnum>
  get values => _$tertiaryAttendanceCaptureSignalResultDtoOutcomeEnumValues;
  static TertiaryAttendanceCaptureSignalResultDtoOutcomeEnum valueOf(
    String name,
  ) => _$tertiaryAttendanceCaptureSignalResultDtoOutcomeEnumValueOf(name);
}

class TertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum
    extends EnumClass {
  /// Learner decision after intake (unchanged by the signal); null when off-roster
  @BuiltValueEnumConst(wireName: r'unmarked')
  static const TertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum
  unmarked =
      _$tertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum_unmarked;

  /// Learner decision after intake (unchanged by the signal); null when off-roster
  @BuiltValueEnumConst(wireName: r'present')
  static const TertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum
  present =
      _$tertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum_present;

  /// Learner decision after intake (unchanged by the signal); null when off-roster
  @BuiltValueEnumConst(wireName: r'absent')
  static const TertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum
  absent = _$tertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum_absent;

  /// Learner decision after intake (unchanged by the signal); null when off-roster
  @BuiltValueEnumConst(wireName: r'late')
  static const TertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum
  late_ = _$tertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum_late_;

  /// Learner decision after intake (unchanged by the signal); null when off-roster
  @BuiltValueEnumConst(wireName: r'excused')
  static const TertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum
  excused =
      _$tertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum_excused;

  static Serializer<TertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum>
  get serializer =>
      _$tertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnumSerializer;

  const TertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum._(
    String name,
  ) : super(name);

  static BuiltSet<TertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum>
  get values =>
      _$tertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnumValues;
  static TertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnum valueOf(
    String name,
  ) => _$tertiaryAttendanceCaptureSignalResultDtoLearnerDecisionEnumValueOf(
    name,
  );
}
