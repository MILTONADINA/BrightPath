//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_grade_dto.g.dart';

/// UpdateGradeDto
///
/// Properties:
/// * [tenantId] - Tenant ID
/// * [studentId] - Student ID
/// * [subjectId] - Subject ID
/// * [assessmentId] - Assessment ID
/// * [classId] - Class ID
/// * [termId] - Term ID
/// * [marksObtained] - Marks obtained
/// * [maxMarks] - Maximum possible marks
/// * [letterGrade] - Letter grade (e.g., A, B+, C)
/// * [points] - Grade points
/// * [remarks] - Teacher remarks
/// * [baseVersion] - The grade updated_at the editor last read (base version) when saving an existing grade. A save against a changed or missing grade is refused with 409 GRADE.STALE_BASE_VERSION and nothing is written. Refused on create.
@BuiltValue()
abstract class UpdateGradeDto
    implements Built<UpdateGradeDto, UpdateGradeDtoBuilder> {
  /// Tenant ID
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Student ID
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  /// Subject ID
  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  /// Assessment ID
  @BuiltValueField(wireName: r'assessment_id')
  String? get assessmentId;

  /// Class ID
  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  /// Term ID
  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  /// Marks obtained
  @BuiltValueField(wireName: r'marks_obtained')
  num? get marksObtained;

  /// Maximum possible marks
  @BuiltValueField(wireName: r'max_marks')
  int? get maxMarks;

  /// Letter grade (e.g., A, B+, C)
  @BuiltValueField(wireName: r'letter_grade')
  String? get letterGrade;

  /// Grade points
  @BuiltValueField(wireName: r'points')
  int? get points;

  /// Teacher remarks
  @BuiltValueField(wireName: r'remarks')
  String? get remarks;

  /// The grade updated_at the editor last read (base version) when saving an existing grade. A save against a changed or missing grade is refused with 409 GRADE.STALE_BASE_VERSION and nothing is written. Refused on create.
  @BuiltValueField(wireName: r'base_version')
  DateTime? get baseVersion;

  UpdateGradeDto._();

  factory UpdateGradeDto([void updates(UpdateGradeDtoBuilder b)]) =
      _$UpdateGradeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateGradeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateGradeDto> get serializer =>
      _$UpdateGradeDtoSerializer();
}

class _$UpdateGradeDtoSerializer
    implements PrimitiveSerializer<UpdateGradeDto> {
  @override
  final Iterable<Type> types = const [UpdateGradeDto, _$UpdateGradeDto];

  @override
  final String wireName = r'UpdateGradeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateGradeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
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
    if (object.classId != null) {
      yield r'class_id';
      yield serializers.serialize(
        object.classId,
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
        specifiedType: const FullType(int),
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
        specifiedType: const FullType(int),
      );
    }
    if (object.remarks != null) {
      yield r'remarks';
      yield serializers.serialize(
        object.remarks,
        specifiedType: const FullType(String),
      );
    }
    if (object.baseVersion != null) {
      yield r'base_version';
      yield serializers.serialize(
        object.baseVersion,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateGradeDto object, {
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
    required UpdateGradeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'subject_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectId = valueDes;
          break;
        case r'assessment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.assessmentId = valueDes;
          break;
        case r'class_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.classId = valueDes;
          break;
        case r'term_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.termId = valueDes;
          break;
        case r'marks_obtained':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.marksObtained = valueDes;
          break;
        case r'max_marks':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.maxMarks = valueDes;
          break;
        case r'letter_grade':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.letterGrade = valueDes;
          break;
        case r'points':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.points = valueDes;
          break;
        case r'remarks':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.remarks = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.baseVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateGradeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateGradeDtoBuilder();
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
