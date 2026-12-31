//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/student_record_owner_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_achievement_response_dto.g.dart';

/// StudentAchievementResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [achievementType]
/// * [title]
/// * [description]
/// * [achievementDate]
/// * [academicYearId]
/// * [termId]
/// * [awardedBy]
/// * [awardName]
/// * [competitionLevel]
/// * [position]
/// * [pointsEarned]
/// * [certificateUrl]
/// * [isPublic]
/// * [createdAt]
/// * [updatedAt]
/// * [sourceVersionId] - Version a governed record in force was read from
/// * [sourceVersion]
/// * [students]
@BuiltValue()
abstract class StudentAchievementResponseDto
    implements
        Built<StudentAchievementResponseDto,
            StudentAchievementResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'achievement_type')
  String get achievementType;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'achievement_date')
  DateTime get achievementDate;

  @BuiltValueField(wireName: r'academic_year_id')
  String? get academicYearId;

  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  @BuiltValueField(wireName: r'awarded_by')
  String? get awardedBy;

  @BuiltValueField(wireName: r'award_name')
  String? get awardName;

  @BuiltValueField(wireName: r'competition_level')
  String? get competitionLevel;

  @BuiltValueField(wireName: r'position')
  String? get position;

  @BuiltValueField(wireName: r'points_earned')
  num? get pointsEarned;

  @BuiltValueField(wireName: r'certificate_url')
  String? get certificateUrl;

  @BuiltValueField(wireName: r'is_public')
  bool? get isPublic;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  /// Version a governed record in force was read from
  @BuiltValueField(wireName: r'source_version_id')
  String? get sourceVersionId;

  @BuiltValueField(wireName: r'source_version')
  int? get sourceVersion;

  @BuiltValueField(wireName: r'students')
  StudentRecordOwnerResponseDto get students;

  StudentAchievementResponseDto._();

  factory StudentAchievementResponseDto(
          [void updates(StudentAchievementResponseDtoBuilder b)]) =
      _$StudentAchievementResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentAchievementResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentAchievementResponseDto> get serializer =>
      _$StudentAchievementResponseDtoSerializer();
}

class _$StudentAchievementResponseDtoSerializer
    implements PrimitiveSerializer<StudentAchievementResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentAchievementResponseDto,
    _$StudentAchievementResponseDto
  ];

  @override
  final String wireName = r'StudentAchievementResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentAchievementResponseDto object, {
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
    yield r'achievement_type';
    yield serializers.serialize(
      object.achievementType,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'achievement_date';
    yield serializers.serialize(
      object.achievementDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'academic_year_id';
    yield object.academicYearId == null
        ? null
        : serializers.serialize(
            object.academicYearId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'term_id';
    yield object.termId == null
        ? null
        : serializers.serialize(
            object.termId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'awarded_by';
    yield object.awardedBy == null
        ? null
        : serializers.serialize(
            object.awardedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'award_name';
    yield object.awardName == null
        ? null
        : serializers.serialize(
            object.awardName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'competition_level';
    yield object.competitionLevel == null
        ? null
        : serializers.serialize(
            object.competitionLevel,
            specifiedType: const FullType.nullable(String),
          );
    yield r'position';
    yield object.position == null
        ? null
        : serializers.serialize(
            object.position,
            specifiedType: const FullType.nullable(String),
          );
    yield r'points_earned';
    yield object.pointsEarned == null
        ? null
        : serializers.serialize(
            object.pointsEarned,
            specifiedType: const FullType.nullable(num),
          );
    yield r'certificate_url';
    yield object.certificateUrl == null
        ? null
        : serializers.serialize(
            object.certificateUrl,
            specifiedType: const FullType.nullable(String),
          );
    yield r'is_public';
    yield object.isPublic == null
        ? null
        : serializers.serialize(
            object.isPublic,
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
    if (object.sourceVersionId != null) {
      yield r'source_version_id';
      yield serializers.serialize(
        object.sourceVersionId,
        specifiedType: const FullType(String),
      );
    }
    if (object.sourceVersion != null) {
      yield r'source_version';
      yield serializers.serialize(
        object.sourceVersion,
        specifiedType: const FullType(int),
      );
    }
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(StudentRecordOwnerResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentAchievementResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required StudentAchievementResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'achievement_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.achievementType = valueDes;
          break;
        case r'title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.title = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'achievement_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.achievementDate = valueDes;
          break;
        case r'academic_year_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.academicYearId = valueDes;
          break;
        case r'term_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.termId = valueDes;
          break;
        case r'awarded_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.awardedBy = valueDes;
          break;
        case r'award_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.awardName = valueDes;
          break;
        case r'competition_level':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.competitionLevel = valueDes;
          break;
        case r'position':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.position = valueDes;
          break;
        case r'points_earned':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.pointsEarned = valueDes;
          break;
        case r'certificate_url':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.certificateUrl = valueDes;
          break;
        case r'is_public':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(bool),
          ) as bool?;
          if (valueDes == null) continue;
          result.isPublic = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'source_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceVersionId = valueDes;
          break;
        case r'source_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.sourceVersion = valueDes;
          break;
        case r'students':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(StudentRecordOwnerResponseDto),
          ) as StudentRecordOwnerResponseDto;
          result.students.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentAchievementResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentAchievementResponseDtoBuilder();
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
