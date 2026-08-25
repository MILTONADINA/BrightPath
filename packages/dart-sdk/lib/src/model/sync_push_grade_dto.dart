//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_push_grade_dto.g.dart';

/// SyncPushGradeDto
///
/// Properties:
/// * [id] - Client-generated record UUID
/// * [studentId]
/// * [subjectId]
/// * [assessmentId]
/// * [classSectionId]
/// * [termId]
/// * [marksObtained]
/// * [maxMarks]
/// * [letterGrade]
/// * [points]
/// * [remarks]
/// * [baseUpdatedAt] - Client's last-known server updated_at; when present, enables stale-write (409) conflict detection (ISO8601)
/// * [clientIntent] - Explicit client write intent; omitted payloads retain strict replay semantics
/// * [clientCreatedAt] - UTC creation time of the queued client operation; retained for queue diagnostics and never authorizes tombstone revival
/// * [tombstoneToken] - Opaque server-issued capability for one exact grade tombstone and payload
/// * [version]
@BuiltValue()
abstract class SyncPushGradeDto
    implements Built<SyncPushGradeDto, SyncPushGradeDtoBuilder> {
  /// Client-generated record UUID
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  @BuiltValueField(wireName: r'term_id')
  String get termId;

  @BuiltValueField(wireName: r'marks_obtained')
  num get marksObtained;

  @BuiltValueField(wireName: r'max_marks')
  num get maxMarks;

  @BuiltValueField(wireName: r'letter_grade')
  String? get letterGrade;

  @BuiltValueField(wireName: r'points')
  num? get points;

  @BuiltValueField(wireName: r'remarks')
  String? get remarks;

  /// Client's last-known server updated_at; when present, enables stale-write (409) conflict detection (ISO8601)
  @BuiltValueField(wireName: r'_base_updated_at')
  String? get baseUpdatedAt;

  /// Explicit client write intent; omitted payloads retain strict replay semantics
  @BuiltValueField(wireName: r'_client_intent')
  SyncPushGradeDtoClientIntentEnum? get clientIntent;
  // enum clientIntentEnum {  overwrite,  create,  };

  /// UTC creation time of the queued client operation; retained for queue diagnostics and never authorizes tombstone revival
  @BuiltValueField(wireName: r'_client_created_at')
  DateTime? get clientCreatedAt;

  /// Opaque server-issued capability for one exact grade tombstone and payload
  @BuiltValueField(wireName: r'_tombstone_token')
  String? get tombstoneToken;

  @BuiltValueField(wireName: r'_version')
  String? get version;

  SyncPushGradeDto._();

  factory SyncPushGradeDto([void updates(SyncPushGradeDtoBuilder b)]) =
      _$SyncPushGradeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncPushGradeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncPushGradeDto> get serializer =>
      _$SyncPushGradeDtoSerializer();
}

class _$SyncPushGradeDtoSerializer
    implements PrimitiveSerializer<SyncPushGradeDto> {
  @override
  final Iterable<Type> types = const [SyncPushGradeDto, _$SyncPushGradeDto];

  @override
  final String wireName = r'SyncPushGradeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncPushGradeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'assessment_id';
    yield serializers.serialize(
      object.assessmentId,
      specifiedType: const FullType(String),
    );
    yield r'class_section_id';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
    yield r'term_id';
    yield serializers.serialize(
      object.termId,
      specifiedType: const FullType(String),
    );
    yield r'marks_obtained';
    yield serializers.serialize(
      object.marksObtained,
      specifiedType: const FullType(num),
    );
    yield r'max_marks';
    yield serializers.serialize(
      object.maxMarks,
      specifiedType: const FullType(num),
    );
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
    if (object.baseUpdatedAt != null) {
      yield r'_base_updated_at';
      yield serializers.serialize(
        object.baseUpdatedAt,
        specifiedType: const FullType(String),
      );
    }
    if (object.clientIntent != null) {
      yield r'_client_intent';
      yield serializers.serialize(
        object.clientIntent,
        specifiedType: const FullType(SyncPushGradeDtoClientIntentEnum),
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
    if (object.version != null) {
      yield r'_version';
      yield serializers.serialize(
        object.version,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncPushGradeDto object, {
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
    required SyncPushGradeDtoBuilder result,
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
        case r'_base_updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.baseUpdatedAt = valueDes;
          break;
        case r'_client_intent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncPushGradeDtoClientIntentEnum,
                    ),
                  )
                  as SyncPushGradeDtoClientIntentEnum;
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
        case r'_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncPushGradeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncPushGradeDtoBuilder();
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

class SyncPushGradeDtoClientIntentEnum extends EnumClass {
  /// Explicit client write intent; omitted payloads retain strict replay semantics
  @BuiltValueEnumConst(wireName: r'overwrite')
  static const SyncPushGradeDtoClientIntentEnum overwrite =
      _$syncPushGradeDtoClientIntentEnum_overwrite;

  /// Explicit client write intent; omitted payloads retain strict replay semantics
  @BuiltValueEnumConst(wireName: r'create')
  static const SyncPushGradeDtoClientIntentEnum create =
      _$syncPushGradeDtoClientIntentEnum_create;

  static Serializer<SyncPushGradeDtoClientIntentEnum> get serializer =>
      _$syncPushGradeDtoClientIntentEnumSerializer;

  const SyncPushGradeDtoClientIntentEnum._(String name) : super(name);

  static BuiltSet<SyncPushGradeDtoClientIntentEnum> get values =>
      _$syncPushGradeDtoClientIntentEnumValues;
  static SyncPushGradeDtoClientIntentEnum valueOf(String name) =>
      _$syncPushGradeDtoClientIntentEnumValueOf(name);
}
