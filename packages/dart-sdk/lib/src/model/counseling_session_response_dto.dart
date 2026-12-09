//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/counseling_session_counselor_dto.dart';
import 'package:brightpath_api/src/model/counseling_session_student_ref_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'counseling_session_response_dto.g.dart';

/// CounselingSessionResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [counselorId]
/// * [sessionType]
/// * [sessionDate]
/// * [sessionTime]
/// * [durationMinutes]
/// * [reason]
/// * [notes]
/// * [recommendations]
/// * [followUpRequired]
/// * [followUpDate]
/// * [status]
/// * [parentNotified]
/// * [confidential]
/// * [createdAt]
/// * [updatedAt]
/// * [students]
/// * [staff]
@BuiltValue()
abstract class CounselingSessionResponseDto
    implements
        Built<
          CounselingSessionResponseDto,
          CounselingSessionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'counselor_id')
  String? get counselorId;

  @BuiltValueField(wireName: r'session_type')
  String? get sessionType;

  @BuiltValueField(wireName: r'session_date')
  DateTime get sessionDate;

  @BuiltValueField(wireName: r'session_time')
  DateTime? get sessionTime;

  @BuiltValueField(wireName: r'duration_minutes')
  int? get durationMinutes;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'recommendations')
  String? get recommendations;

  @BuiltValueField(wireName: r'follow_up_required')
  bool? get followUpRequired;

  @BuiltValueField(wireName: r'follow_up_date')
  DateTime? get followUpDate;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'parent_notified')
  bool? get parentNotified;

  @BuiltValueField(wireName: r'confidential')
  bool? get confidential;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'students')
  CounselingSessionStudentRefDto get students;

  @BuiltValueField(wireName: r'staff')
  CounselingSessionCounselorDto? get staff;

  CounselingSessionResponseDto._();

  factory CounselingSessionResponseDto([
    void updates(CounselingSessionResponseDtoBuilder b),
  ]) = _$CounselingSessionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CounselingSessionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CounselingSessionResponseDto> get serializer =>
      _$CounselingSessionResponseDtoSerializer();
}

class _$CounselingSessionResponseDtoSerializer
    implements PrimitiveSerializer<CounselingSessionResponseDto> {
  @override
  final Iterable<Type> types = const [
    CounselingSessionResponseDto,
    _$CounselingSessionResponseDto,
  ];

  @override
  final String wireName = r'CounselingSessionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CounselingSessionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'counselor_id';
    yield object.counselorId == null
        ? null
        : serializers.serialize(
            object.counselorId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'session_type';
    yield object.sessionType == null
        ? null
        : serializers.serialize(
            object.sessionType,
            specifiedType: const FullType.nullable(String),
          );
    yield r'session_date';
    yield serializers.serialize(
      object.sessionDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'session_time';
    yield object.sessionTime == null
        ? null
        : serializers.serialize(
            object.sessionTime,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'duration_minutes';
    yield object.durationMinutes == null
        ? null
        : serializers.serialize(
            object.durationMinutes,
            specifiedType: const FullType.nullable(int),
          );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'recommendations';
    yield object.recommendations == null
        ? null
        : serializers.serialize(
            object.recommendations,
            specifiedType: const FullType.nullable(String),
          );
    yield r'follow_up_required';
    yield object.followUpRequired == null
        ? null
        : serializers.serialize(
            object.followUpRequired,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'follow_up_date';
    yield object.followUpDate == null
        ? null
        : serializers.serialize(
            object.followUpDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'parent_notified';
    yield object.parentNotified == null
        ? null
        : serializers.serialize(
            object.parentNotified,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'confidential';
    yield object.confidential == null
        ? null
        : serializers.serialize(
            object.confidential,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(CounselingSessionStudentRefDto),
    );
    yield r'staff';
    yield object.staff == null
        ? null
        : serializers.serialize(
            object.staff,
            specifiedType: const FullType.nullable(
              CounselingSessionCounselorDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CounselingSessionResponseDto object, {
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
    required CounselingSessionResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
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
        case r'session_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.sessionType = valueDes;
          break;
        case r'session_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.sessionDate = valueDes;
          break;
        case r'session_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.sessionTime = valueDes;
          break;
        case r'duration_minutes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.durationMinutes = valueDes;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.notes = valueDes;
          break;
        case r'recommendations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.recommendations = valueDes;
          break;
        case r'follow_up_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.followUpRequired = valueDes;
          break;
        case r'follow_up_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.followUpDate = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'parent_notified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.parentNotified = valueDes;
          break;
        case r'confidential':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.confidential = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'students':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CounselingSessionStudentRefDto,
                    ),
                  )
                  as CounselingSessionStudentRefDto;
          result.students.replace(valueDes);
          break;
        case r'staff':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      CounselingSessionCounselorDto,
                    ),
                  )
                  as CounselingSessionCounselorDto?;
          if (valueDes == null) continue;
          result.staff.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CounselingSessionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CounselingSessionResponseDtoBuilder();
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
