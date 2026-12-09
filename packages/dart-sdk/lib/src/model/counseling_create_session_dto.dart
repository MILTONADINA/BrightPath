//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'counseling_create_session_dto.g.dart';

/// CounselingCreateSessionDto
///
/// Properties:
/// * [studentId] - Student UUID
/// * [counselorId] - Assigned counselor (staff) UUID. May be null when unassigned.
/// * [date] - Full ISO datetime; split into session_date + session_time.
/// * [type] - Session category (alias of session_type).
/// * [sessionDate] - Session date (YYYY-MM-DD).
/// * [sessionTime] - Session time (HH:mm or HH:mm:ss).
/// * [sessionType] - Session category.
/// * [durationMinutes] - Planned duration in minutes.
/// * [summary] - Session summary (alias of reason).
/// * [reason] - Reason / presenting concern.
/// * [notes] - Free-form notes.
/// * [recommendations] - Counselor recommendations.
/// * [followUpRequired] - Whether a follow-up is required.
/// * [followUpDate] - Follow-up date (YYYY-MM-DD).
/// * [confidential] - Confidential flag (alias is_confidential). Defaults true.
/// * [isConfidential] - Confidential flag (alias of confidential).
/// * [parentNotified] - Whether the parent was notified.
/// * [status] - Session status.
@BuiltValue()
abstract class CounselingCreateSessionDto
    implements
        Built<CounselingCreateSessionDto, CounselingCreateSessionDtoBuilder> {
  /// Student UUID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Assigned counselor (staff) UUID. May be null when unassigned.
  @BuiltValueField(wireName: r'counselor_id')
  String? get counselorId;

  /// Full ISO datetime; split into session_date + session_time.
  @BuiltValueField(wireName: r'date')
  String? get date;

  /// Session category (alias of session_type).
  @BuiltValueField(wireName: r'type')
  String? get type;

  /// Session date (YYYY-MM-DD).
  @BuiltValueField(wireName: r'session_date')
  String? get sessionDate;

  /// Session time (HH:mm or HH:mm:ss).
  @BuiltValueField(wireName: r'session_time')
  String? get sessionTime;

  /// Session category.
  @BuiltValueField(wireName: r'session_type')
  String? get sessionType;

  /// Planned duration in minutes.
  @BuiltValueField(wireName: r'duration_minutes')
  num? get durationMinutes;

  /// Session summary (alias of reason).
  @BuiltValueField(wireName: r'summary')
  String? get summary;

  /// Reason / presenting concern.
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Free-form notes.
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Counselor recommendations.
  @BuiltValueField(wireName: r'recommendations')
  String? get recommendations;

  /// Whether a follow-up is required.
  @BuiltValueField(wireName: r'follow_up_required')
  bool? get followUpRequired;

  /// Follow-up date (YYYY-MM-DD).
  @BuiltValueField(wireName: r'follow_up_date')
  String? get followUpDate;

  /// Confidential flag (alias is_confidential). Defaults true.
  @BuiltValueField(wireName: r'confidential')
  bool? get confidential;

  /// Confidential flag (alias of confidential).
  @BuiltValueField(wireName: r'is_confidential')
  bool? get isConfidential;

  /// Whether the parent was notified.
  @BuiltValueField(wireName: r'parent_notified')
  bool? get parentNotified;

  /// Session status.
  @BuiltValueField(wireName: r'status')
  CounselingCreateSessionDtoStatusEnum? get status;
  // enum statusEnum {  scheduled,  completed,  cancelled,  no_show,  };

  CounselingCreateSessionDto._();

  factory CounselingCreateSessionDto([
    void updates(CounselingCreateSessionDtoBuilder b),
  ]) = _$CounselingCreateSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CounselingCreateSessionDtoBuilder b) =>
      b..status = CounselingCreateSessionDtoStatusEnum.valueOf('scheduled');

  @BuiltValueSerializer(custom: true)
  static Serializer<CounselingCreateSessionDto> get serializer =>
      _$CounselingCreateSessionDtoSerializer();
}

class _$CounselingCreateSessionDtoSerializer
    implements PrimitiveSerializer<CounselingCreateSessionDto> {
  @override
  final Iterable<Type> types = const [
    CounselingCreateSessionDto,
    _$CounselingCreateSessionDto,
  ];

  @override
  final String wireName = r'CounselingCreateSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CounselingCreateSessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    if (object.counselorId != null) {
      yield r'counselor_id';
      yield serializers.serialize(
        object.counselorId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.date != null) {
      yield r'date';
      yield serializers.serialize(
        object.date,
        specifiedType: const FullType(String),
      );
    }
    if (object.type != null) {
      yield r'type';
      yield serializers.serialize(
        object.type,
        specifiedType: const FullType(String),
      );
    }
    if (object.sessionDate != null) {
      yield r'session_date';
      yield serializers.serialize(
        object.sessionDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.sessionTime != null) {
      yield r'session_time';
      yield serializers.serialize(
        object.sessionTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.sessionType != null) {
      yield r'session_type';
      yield serializers.serialize(
        object.sessionType,
        specifiedType: const FullType(String),
      );
    }
    if (object.durationMinutes != null) {
      yield r'duration_minutes';
      yield serializers.serialize(
        object.durationMinutes,
        specifiedType: const FullType(num),
      );
    }
    if (object.summary != null) {
      yield r'summary';
      yield serializers.serialize(
        object.summary,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.recommendations != null) {
      yield r'recommendations';
      yield serializers.serialize(
        object.recommendations,
        specifiedType: const FullType(String),
      );
    }
    if (object.followUpRequired != null) {
      yield r'follow_up_required';
      yield serializers.serialize(
        object.followUpRequired,
        specifiedType: const FullType(bool),
      );
    }
    if (object.followUpDate != null) {
      yield r'follow_up_date';
      yield serializers.serialize(
        object.followUpDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.confidential != null) {
      yield r'confidential';
      yield serializers.serialize(
        object.confidential,
        specifiedType: const FullType(bool),
      );
    }
    if (object.isConfidential != null) {
      yield r'is_confidential';
      yield serializers.serialize(
        object.isConfidential,
        specifiedType: const FullType(bool),
      );
    }
    if (object.parentNotified != null) {
      yield r'parent_notified';
      yield serializers.serialize(
        object.parentNotified,
        specifiedType: const FullType(bool),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(CounselingCreateSessionDtoStatusEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CounselingCreateSessionDto object, {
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
    required CounselingCreateSessionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'counselor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.counselorId = valueDes;
          break;
        case r'date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.date = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'session_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionDate = valueDes;
          break;
        case r'session_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionTime = valueDes;
          break;
        case r'session_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionType = valueDes;
          break;
        case r'duration_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.durationMinutes = valueDes;
          break;
        case r'summary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.summary = valueDes;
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
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'recommendations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recommendations = valueDes;
          break;
        case r'follow_up_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.followUpRequired = valueDes;
          break;
        case r'follow_up_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.followUpDate = valueDes;
          break;
        case r'confidential':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.confidential = valueDes;
          break;
        case r'is_confidential':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isConfidential = valueDes;
          break;
        case r'parent_notified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.parentNotified = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CounselingCreateSessionDtoStatusEnum,
                    ),
                  )
                  as CounselingCreateSessionDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CounselingCreateSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CounselingCreateSessionDtoBuilder();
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

class CounselingCreateSessionDtoStatusEnum extends EnumClass {
  /// Session status.
  @BuiltValueEnumConst(wireName: r'scheduled')
  static const CounselingCreateSessionDtoStatusEnum scheduled =
      _$counselingCreateSessionDtoStatusEnum_scheduled;

  /// Session status.
  @BuiltValueEnumConst(wireName: r'completed')
  static const CounselingCreateSessionDtoStatusEnum completed =
      _$counselingCreateSessionDtoStatusEnum_completed;

  /// Session status.
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const CounselingCreateSessionDtoStatusEnum cancelled =
      _$counselingCreateSessionDtoStatusEnum_cancelled;

  /// Session status.
  @BuiltValueEnumConst(wireName: r'no_show')
  static const CounselingCreateSessionDtoStatusEnum noShow =
      _$counselingCreateSessionDtoStatusEnum_noShow;

  static Serializer<CounselingCreateSessionDtoStatusEnum> get serializer =>
      _$counselingCreateSessionDtoStatusEnumSerializer;

  const CounselingCreateSessionDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CounselingCreateSessionDtoStatusEnum> get values =>
      _$counselingCreateSessionDtoStatusEnumValues;
  static CounselingCreateSessionDtoStatusEnum valueOf(String name) =>
      _$counselingCreateSessionDtoStatusEnumValueOf(name);
}
