//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:brightpath_api/src/model/sync_attendance_entry_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_push_record_dto.g.dart';

/// SyncPushRecordDto
///
/// Properties:
/// * [id]
/// * [classId]
/// * [studentId]
/// * [subjectId]
/// * [assessmentId]
/// * [classSectionId]
/// * [termId]
/// * [date]
/// * [visitDate]
/// * [visitTime]
/// * [roundTime]
/// * [status]
/// * [notes]
/// * [entries]
/// * [marksObtained]
/// * [maxMarks]
/// * [letterGrade]
/// * [points]
/// * [remarks]
/// * [complaint]
/// * [diagnosis]
/// * [treatment]
/// * [prescription]
/// * [temperature]
/// * [bloodPressure]
/// * [weight]
/// * [referredTo]
/// * [returnToClass]
/// * [checkpoint]
/// * [baseUpdatedAt]
/// * [version]
/// * [clientIntent]
/// * [clientCreatedAt]
/// * [tombstoneToken]
@BuiltValue()
abstract class SyncPushRecordDto
    implements Built<SyncPushRecordDto, SyncPushRecordDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String? get id;

  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  @BuiltValueField(wireName: r'assessment_id')
  String? get assessmentId;

  @BuiltValueField(wireName: r'class_section_id')
  String? get classSectionId;

  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  @BuiltValueField(wireName: r'date')
  Date? get date;

  @BuiltValueField(wireName: r'visit_date')
  Date? get visitDate;

  @BuiltValueField(wireName: r'visit_time')
  String? get visitTime;

  @BuiltValueField(wireName: r'round_time')
  DateTime? get roundTime;

  @BuiltValueField(wireName: r'status')
  SyncPushRecordDtoStatusEnum? get status;
  // enum statusEnum {  draft,  submitted,  approved,  observation,  discharged,  admitted,  referred,  clear,  issue,  };

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'entries')
  BuiltList<SyncAttendanceEntryDto>? get entries;

  @BuiltValueField(wireName: r'marks_obtained')
  num? get marksObtained;

  @BuiltValueField(wireName: r'max_marks')
  num? get maxMarks;

  @BuiltValueField(wireName: r'letter_grade')
  String? get letterGrade;

  @BuiltValueField(wireName: r'points')
  num? get points;

  @BuiltValueField(wireName: r'remarks')
  String? get remarks;

  @BuiltValueField(wireName: r'complaint')
  String? get complaint;

  @BuiltValueField(wireName: r'diagnosis')
  String? get diagnosis;

  @BuiltValueField(wireName: r'treatment')
  String? get treatment;

  @BuiltValueField(wireName: r'prescription')
  String? get prescription;

  @BuiltValueField(wireName: r'temperature')
  num? get temperature;

  @BuiltValueField(wireName: r'blood_pressure')
  String? get bloodPressure;

  @BuiltValueField(wireName: r'weight')
  num? get weight;

  @BuiltValueField(wireName: r'referred_to')
  String? get referredTo;

  @BuiltValueField(wireName: r'return_to_class')
  bool? get returnToClass;

  @BuiltValueField(wireName: r'checkpoint')
  String? get checkpoint;

  @BuiltValueField(wireName: r'_base_updated_at')
  DateTime? get baseUpdatedAt;

  @BuiltValueField(wireName: r'_version')
  String? get version;

  @BuiltValueField(wireName: r'_client_intent')
  SyncPushRecordDtoClientIntentEnum? get clientIntent;
  // enum clientIntentEnum {  overwrite,  create,  };

  @BuiltValueField(wireName: r'_client_created_at')
  DateTime? get clientCreatedAt;

  @BuiltValueField(wireName: r'_tombstone_token')
  String? get tombstoneToken;

  SyncPushRecordDto._();

  factory SyncPushRecordDto([void updates(SyncPushRecordDtoBuilder b)]) =
      _$SyncPushRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncPushRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncPushRecordDto> get serializer =>
      _$SyncPushRecordDtoSerializer();
}

class _$SyncPushRecordDtoSerializer
    implements PrimitiveSerializer<SyncPushRecordDto> {
  @override
  final Iterable<Type> types = const [SyncPushRecordDto, _$SyncPushRecordDto];

  @override
  final String wireName = r'SyncPushRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncPushRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.id != null) {
      yield r'id';
      yield serializers.serialize(
        object.id,
        specifiedType: const FullType(String),
      );
    }
    if (object.classId != null) {
      yield r'class_id';
      yield serializers.serialize(
        object.classId,
        specifiedType: const FullType(String),
      );
    }
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.subjectId != null) {
      yield r'subject_id';
      yield serializers.serialize(
        object.subjectId,
        specifiedType: const FullType(String),
      );
    }
    if (object.assessmentId != null) {
      yield r'assessment_id';
      yield serializers.serialize(
        object.assessmentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.classSectionId != null) {
      yield r'class_section_id';
      yield serializers.serialize(
        object.classSectionId,
        specifiedType: const FullType(String),
      );
    }
    if (object.termId != null) {
      yield r'term_id';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType(String),
      );
    }
    if (object.date != null) {
      yield r'date';
      yield serializers.serialize(
        object.date,
        specifiedType: const FullType(Date),
      );
    }
    if (object.visitDate != null) {
      yield r'visit_date';
      yield serializers.serialize(
        object.visitDate,
        specifiedType: const FullType(Date),
      );
    }
    if (object.visitTime != null) {
      yield r'visit_time';
      yield serializers.serialize(
        object.visitTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.roundTime != null) {
      yield r'round_time';
      yield serializers.serialize(
        object.roundTime,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(SyncPushRecordDtoStatusEnum),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.entries != null) {
      yield r'entries';
      yield serializers.serialize(
        object.entries,
        specifiedType: const FullType(BuiltList, [
          FullType(SyncAttendanceEntryDto),
        ]),
      );
    }
    if (object.marksObtained != null) {
      yield r'marks_obtained';
      yield serializers.serialize(
        object.marksObtained,
        specifiedType: const FullType(num),
      );
    }
    if (object.maxMarks != null) {
      yield r'max_marks';
      yield serializers.serialize(
        object.maxMarks,
        specifiedType: const FullType(num),
      );
    }
    if (object.letterGrade != null) {
      yield r'letter_grade';
      yield serializers.serialize(
        object.letterGrade,
        specifiedType: const FullType(String),
      );
    }
    if (object.points != null) {
      yield r'points';
      yield serializers.serialize(
        object.points,
        specifiedType: const FullType(num),
      );
    }
    if (object.remarks != null) {
      yield r'remarks';
      yield serializers.serialize(
        object.remarks,
        specifiedType: const FullType(String),
      );
    }
    if (object.complaint != null) {
      yield r'complaint';
      yield serializers.serialize(
        object.complaint,
        specifiedType: const FullType(String),
      );
    }
    if (object.diagnosis != null) {
      yield r'diagnosis';
      yield serializers.serialize(
        object.diagnosis,
        specifiedType: const FullType(String),
      );
    }
    if (object.treatment != null) {
      yield r'treatment';
      yield serializers.serialize(
        object.treatment,
        specifiedType: const FullType(String),
      );
    }
    if (object.prescription != null) {
      yield r'prescription';
      yield serializers.serialize(
        object.prescription,
        specifiedType: const FullType(String),
      );
    }
    if (object.temperature != null) {
      yield r'temperature';
      yield serializers.serialize(
        object.temperature,
        specifiedType: const FullType(num),
      );
    }
    if (object.bloodPressure != null) {
      yield r'blood_pressure';
      yield serializers.serialize(
        object.bloodPressure,
        specifiedType: const FullType(String),
      );
    }
    if (object.weight != null) {
      yield r'weight';
      yield serializers.serialize(
        object.weight,
        specifiedType: const FullType(num),
      );
    }
    if (object.referredTo != null) {
      yield r'referred_to';
      yield serializers.serialize(
        object.referredTo,
        specifiedType: const FullType(String),
      );
    }
    if (object.returnToClass != null) {
      yield r'return_to_class';
      yield serializers.serialize(
        object.returnToClass,
        specifiedType: const FullType(bool),
      );
    }
    if (object.checkpoint != null) {
      yield r'checkpoint';
      yield serializers.serialize(
        object.checkpoint,
        specifiedType: const FullType(String),
      );
    }
    if (object.baseUpdatedAt != null) {
      yield r'_base_updated_at';
      yield serializers.serialize(
        object.baseUpdatedAt,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.version != null) {
      yield r'_version';
      yield serializers.serialize(
        object.version,
        specifiedType: const FullType(String),
      );
    }
    if (object.clientIntent != null) {
      yield r'_client_intent';
      yield serializers.serialize(
        object.clientIntent,
        specifiedType: const FullType(SyncPushRecordDtoClientIntentEnum),
      );
    }
    if (object.clientCreatedAt != null) {
      yield r'_client_created_at';
      yield serializers.serialize(
        object.clientCreatedAt,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.tombstoneToken != null) {
      yield r'_tombstone_token';
      yield serializers.serialize(
        object.tombstoneToken,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncPushRecordDto object, {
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
    required SyncPushRecordDtoBuilder result,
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
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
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
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
          break;
        case r'assessment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentId = valueDes;
          break;
        case r'class_section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
          break;
        case r'term_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        case r'date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.date = valueDes;
          break;
        case r'visit_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.visitDate = valueDes;
          break;
        case r'visit_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.visitTime = valueDes;
          break;
        case r'round_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.roundTime = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SyncPushRecordDtoStatusEnum),
                  )
                  as SyncPushRecordDtoStatusEnum;
          result.status = valueDes;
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
        case r'entries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SyncAttendanceEntryDto),
                    ]),
                  )
                  as BuiltList<SyncAttendanceEntryDto>;
          result.entries.replace(valueDes);
          break;
        case r'marks_obtained':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.marksObtained = valueDes;
          break;
        case r'max_marks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxMarks = valueDes;
          break;
        case r'letter_grade':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.letterGrade = valueDes;
          break;
        case r'points':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.points = valueDes;
          break;
        case r'remarks':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.remarks = valueDes;
          break;
        case r'complaint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.complaint = valueDes;
          break;
        case r'diagnosis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.diagnosis = valueDes;
          break;
        case r'treatment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.treatment = valueDes;
          break;
        case r'prescription':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.prescription = valueDes;
          break;
        case r'temperature':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.temperature = valueDes;
          break;
        case r'blood_pressure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bloodPressure = valueDes;
          break;
        case r'weight':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.weight = valueDes;
          break;
        case r'referred_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.referredTo = valueDes;
          break;
        case r'return_to_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.returnToClass = valueDes;
          break;
        case r'checkpoint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.checkpoint = valueDes;
          break;
        case r'_base_updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.baseUpdatedAt = valueDes;
          break;
        case r'_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.version = valueDes;
          break;
        case r'_client_intent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncPushRecordDtoClientIntentEnum,
                    ),
                  )
                  as SyncPushRecordDtoClientIntentEnum;
          result.clientIntent = valueDes;
          break;
        case r'_client_created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.clientCreatedAt = valueDes;
          break;
        case r'_tombstone_token':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tombstoneToken = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncPushRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncPushRecordDtoBuilder();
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

class SyncPushRecordDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const SyncPushRecordDtoStatusEnum draft =
      _$syncPushRecordDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'submitted')
  static const SyncPushRecordDtoStatusEnum submitted =
      _$syncPushRecordDtoStatusEnum_submitted;
  @BuiltValueEnumConst(wireName: r'approved')
  static const SyncPushRecordDtoStatusEnum approved =
      _$syncPushRecordDtoStatusEnum_approved;
  @BuiltValueEnumConst(wireName: r'observation')
  static const SyncPushRecordDtoStatusEnum observation =
      _$syncPushRecordDtoStatusEnum_observation;
  @BuiltValueEnumConst(wireName: r'discharged')
  static const SyncPushRecordDtoStatusEnum discharged =
      _$syncPushRecordDtoStatusEnum_discharged;
  @BuiltValueEnumConst(wireName: r'admitted')
  static const SyncPushRecordDtoStatusEnum admitted =
      _$syncPushRecordDtoStatusEnum_admitted;
  @BuiltValueEnumConst(wireName: r'referred')
  static const SyncPushRecordDtoStatusEnum referred =
      _$syncPushRecordDtoStatusEnum_referred;
  @BuiltValueEnumConst(wireName: r'clear')
  static const SyncPushRecordDtoStatusEnum clear =
      _$syncPushRecordDtoStatusEnum_clear;
  @BuiltValueEnumConst(wireName: r'issue')
  static const SyncPushRecordDtoStatusEnum issue =
      _$syncPushRecordDtoStatusEnum_issue;

  static Serializer<SyncPushRecordDtoStatusEnum> get serializer =>
      _$syncPushRecordDtoStatusEnumSerializer;

  const SyncPushRecordDtoStatusEnum._(String name) : super(name);

  static BuiltSet<SyncPushRecordDtoStatusEnum> get values =>
      _$syncPushRecordDtoStatusEnumValues;
  static SyncPushRecordDtoStatusEnum valueOf(String name) =>
      _$syncPushRecordDtoStatusEnumValueOf(name);
}

class SyncPushRecordDtoClientIntentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'overwrite')
  static const SyncPushRecordDtoClientIntentEnum overwrite =
      _$syncPushRecordDtoClientIntentEnum_overwrite;
  @BuiltValueEnumConst(wireName: r'create')
  static const SyncPushRecordDtoClientIntentEnum create =
      _$syncPushRecordDtoClientIntentEnum_create;

  static Serializer<SyncPushRecordDtoClientIntentEnum> get serializer =>
      _$syncPushRecordDtoClientIntentEnumSerializer;

  const SyncPushRecordDtoClientIntentEnum._(String name) : super(name);

  static BuiltSet<SyncPushRecordDtoClientIntentEnum> get values =>
      _$syncPushRecordDtoClientIntentEnumValues;
  static SyncPushRecordDtoClientIntentEnum valueOf(String name) =>
      _$syncPushRecordDtoClientIntentEnumValueOf(name);
}
