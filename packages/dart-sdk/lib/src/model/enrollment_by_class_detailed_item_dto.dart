//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/enrollment_student_with_profile_ref_dto.dart';
import 'package:brightpath_api/src/model/enrollment_class_section_ref_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrollment_by_class_detailed_item_dto.g.dart';

/// EnrollmentByClassDetailedItemDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [academicYearId]
/// * [termId]
/// * [gradeLevelId]
/// * [classSectionId]
/// * [status]
/// * [enrollmentDate]
/// * [completionDate]
/// * [promotedTo]
/// * [transferDetails]
/// * [createdAt]
/// * [updatedAt]
/// * [deletedAt]
/// * [recordKind] - `id` serves only the actions of this kind of row
/// * [students]
/// * [classSections]
@BuiltValue()
abstract class EnrollmentByClassDetailedItemDto
    implements
        Built<EnrollmentByClassDetailedItemDto,
            EnrollmentByClassDetailedItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  @BuiltValueField(wireName: r'grade_level_id')
  String get gradeLevelId;

  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'enrollment_date')
  DateTime get enrollmentDate;

  @BuiltValueField(wireName: r'completion_date')
  DateTime? get completionDate;

  @BuiltValueField(wireName: r'promoted_to')
  String? get promotedTo;

  @BuiltValueField(wireName: r'transfer_details')
  BuiltMap<String, JsonObject?>? get transferDetails;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'deleted_at')
  DateTime? get deletedAt;

  /// `id` serves only the actions of this kind of row
  @BuiltValueField(wireName: r'record_kind')
  EnrollmentByClassDetailedItemDtoRecordKindEnum get recordKind;
  // enum recordKindEnum {  membership,  enrolment,  };

  @BuiltValueField(wireName: r'students')
  EnrollmentStudentWithProfileRefDto get students;

  @BuiltValueField(wireName: r'class_sections')
  EnrollmentClassSectionRefDto get classSections;

  EnrollmentByClassDetailedItemDto._();

  factory EnrollmentByClassDetailedItemDto(
          [void updates(EnrollmentByClassDetailedItemDtoBuilder b)]) =
      _$EnrollmentByClassDetailedItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrollmentByClassDetailedItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrollmentByClassDetailedItemDto> get serializer =>
      _$EnrollmentByClassDetailedItemDtoSerializer();
}

class _$EnrollmentByClassDetailedItemDtoSerializer
    implements PrimitiveSerializer<EnrollmentByClassDetailedItemDto> {
  @override
  final Iterable<Type> types = const [
    EnrollmentByClassDetailedItemDto,
    _$EnrollmentByClassDetailedItemDto
  ];

  @override
  final String wireName = r'EnrollmentByClassDetailedItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrollmentByClassDetailedItemDto object, {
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
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'term_id';
    yield object.termId == null
        ? null
        : serializers.serialize(
            object.termId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'grade_level_id';
    yield serializers.serialize(
      object.gradeLevelId,
      specifiedType: const FullType(String),
    );
    yield r'class_section_id';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'enrollment_date';
    yield serializers.serialize(
      object.enrollmentDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'completion_date';
    yield object.completionDate == null
        ? null
        : serializers.serialize(
            object.completionDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'promoted_to';
    yield object.promotedTo == null
        ? null
        : serializers.serialize(
            object.promotedTo,
            specifiedType: const FullType.nullable(String),
          );
    yield r'transfer_details';
    yield object.transferDetails == null
        ? null
        : serializers.serialize(
            object.transferDetails,
            specifiedType: const FullType.nullable(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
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
    yield r'deleted_at';
    yield object.deletedAt == null
        ? null
        : serializers.serialize(
            object.deletedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'record_kind';
    yield serializers.serialize(
      object.recordKind,
      specifiedType:
          const FullType(EnrollmentByClassDetailedItemDtoRecordKindEnum),
    );
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(EnrollmentStudentWithProfileRefDto),
    );
    yield r'class_sections';
    yield serializers.serialize(
      object.classSections,
      specifiedType: const FullType(EnrollmentClassSectionRefDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrollmentByClassDetailedItemDto object, {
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
    required EnrollmentByClassDetailedItemDtoBuilder result,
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
        case r'academic_year_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
        case r'grade_level_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.gradeLevelId = valueDes;
          break;
        case r'class_section_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.classSectionId = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'enrollment_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.enrollmentDate = valueDes;
          break;
        case r'completion_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.completionDate = valueDes;
          break;
        case r'promoted_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.promotedTo = valueDes;
          break;
        case r'transfer_details':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.transferDetails.replace(valueDes);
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
        case r'deleted_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.deletedAt = valueDes;
          break;
        case r'record_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(EnrollmentByClassDetailedItemDtoRecordKindEnum),
          ) as EnrollmentByClassDetailedItemDtoRecordKindEnum;
          result.recordKind = valueDes;
          break;
        case r'students':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(EnrollmentStudentWithProfileRefDto),
          ) as EnrollmentStudentWithProfileRefDto;
          result.students.replace(valueDes);
          break;
        case r'class_sections':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(EnrollmentClassSectionRefDto),
          ) as EnrollmentClassSectionRefDto;
          result.classSections.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrollmentByClassDetailedItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrollmentByClassDetailedItemDtoBuilder();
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

class EnrollmentByClassDetailedItemDtoRecordKindEnum extends EnumClass {
  /// `id` serves only the actions of this kind of row
  @BuiltValueEnumConst(wireName: r'membership')
  static const EnrollmentByClassDetailedItemDtoRecordKindEnum membership =
      _$enrollmentByClassDetailedItemDtoRecordKindEnum_membership;

  /// `id` serves only the actions of this kind of row
  @BuiltValueEnumConst(wireName: r'enrolment')
  static const EnrollmentByClassDetailedItemDtoRecordKindEnum enrolment =
      _$enrollmentByClassDetailedItemDtoRecordKindEnum_enrolment;

  static Serializer<EnrollmentByClassDetailedItemDtoRecordKindEnum>
      get serializer =>
          _$enrollmentByClassDetailedItemDtoRecordKindEnumSerializer;

  const EnrollmentByClassDetailedItemDtoRecordKindEnum._(String name)
      : super(name);

  static BuiltSet<EnrollmentByClassDetailedItemDtoRecordKindEnum> get values =>
      _$enrollmentByClassDetailedItemDtoRecordKindEnumValues;
  static EnrollmentByClassDetailedItemDtoRecordKindEnum valueOf(String name) =>
      _$enrollmentByClassDetailedItemDtoRecordKindEnumValueOf(name);
}
