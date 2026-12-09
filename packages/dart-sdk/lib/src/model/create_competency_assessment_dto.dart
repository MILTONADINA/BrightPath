//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_competency_assessment_dto.g.dart';

/// CreateCompetencyAssessmentDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [unitId] - Competency unit ID
/// * [enrollmentId] - Program enrollment ID
/// * [theoryResult] - Theory result
/// * [practicalResult] - Practical result
/// * [assessmentDate] - Assessment date
/// * [feedback] - Assessor feedback
/// * [attemptNumber] - Attempt number
@BuiltValue()
abstract class CreateCompetencyAssessmentDto
    implements
        Built<
          CreateCompetencyAssessmentDto,
          CreateCompetencyAssessmentDtoBuilder
        > {
  /// Student ID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Competency unit ID
  @BuiltValueField(wireName: r'unit_id')
  String get unitId;

  /// Program enrollment ID
  @BuiltValueField(wireName: r'enrollment_id')
  String get enrollmentId;

  /// Theory result
  @BuiltValueField(wireName: r'theory_result')
  CreateCompetencyAssessmentDtoTheoryResultEnum? get theoryResult;
  // enum theoryResultEnum {  competent,  not_yet_competent,  absent,  };

  /// Practical result
  @BuiltValueField(wireName: r'practical_result')
  CreateCompetencyAssessmentDtoPracticalResultEnum? get practicalResult;
  // enum practicalResultEnum {  competent,  not_yet_competent,  absent,  };

  /// Assessment date
  @BuiltValueField(wireName: r'assessment_date')
  String? get assessmentDate;

  /// Assessor feedback
  @BuiltValueField(wireName: r'feedback')
  String? get feedback;

  /// Attempt number
  @BuiltValueField(wireName: r'attempt_number')
  num? get attemptNumber;

  CreateCompetencyAssessmentDto._();

  factory CreateCompetencyAssessmentDto([
    void updates(CreateCompetencyAssessmentDtoBuilder b),
  ]) = _$CreateCompetencyAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCompetencyAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCompetencyAssessmentDto> get serializer =>
      _$CreateCompetencyAssessmentDtoSerializer();
}

class _$CreateCompetencyAssessmentDtoSerializer
    implements PrimitiveSerializer<CreateCompetencyAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    CreateCompetencyAssessmentDto,
    _$CreateCompetencyAssessmentDto,
  ];

  @override
  final String wireName = r'CreateCompetencyAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCompetencyAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'unit_id';
    yield serializers.serialize(
      object.unitId,
      specifiedType: const FullType(String),
    );
    yield r'enrollment_id';
    yield serializers.serialize(
      object.enrollmentId,
      specifiedType: const FullType(String),
    );
    if (object.theoryResult != null) {
      yield r'theory_result';
      yield serializers.serialize(
        object.theoryResult,
        specifiedType: const FullType(
          CreateCompetencyAssessmentDtoTheoryResultEnum,
        ),
      );
    }
    if (object.practicalResult != null) {
      yield r'practical_result';
      yield serializers.serialize(
        object.practicalResult,
        specifiedType: const FullType(
          CreateCompetencyAssessmentDtoPracticalResultEnum,
        ),
      );
    }
    if (object.assessmentDate != null) {
      yield r'assessment_date';
      yield serializers.serialize(
        object.assessmentDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.feedback != null) {
      yield r'feedback';
      yield serializers.serialize(
        object.feedback,
        specifiedType: const FullType(String),
      );
    }
    if (object.attemptNumber != null) {
      yield r'attempt_number';
      yield serializers.serialize(
        object.attemptNumber,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateCompetencyAssessmentDto object, {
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
    required CreateCompetencyAssessmentDtoBuilder result,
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
        case r'unit_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitId = valueDes;
          break;
        case r'enrollment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.enrollmentId = valueDes;
          break;
        case r'theory_result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateCompetencyAssessmentDtoTheoryResultEnum,
                    ),
                  )
                  as CreateCompetencyAssessmentDtoTheoryResultEnum;
          result.theoryResult = valueDes;
          break;
        case r'practical_result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateCompetencyAssessmentDtoPracticalResultEnum,
                    ),
                  )
                  as CreateCompetencyAssessmentDtoPracticalResultEnum;
          result.practicalResult = valueDes;
          break;
        case r'assessment_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentDate = valueDes;
          break;
        case r'feedback':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.feedback = valueDes;
          break;
        case r'attempt_number':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.attemptNumber = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateCompetencyAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCompetencyAssessmentDtoBuilder();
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

class CreateCompetencyAssessmentDtoTheoryResultEnum extends EnumClass {
  /// Theory result
  @BuiltValueEnumConst(wireName: r'competent')
  static const CreateCompetencyAssessmentDtoTheoryResultEnum competent =
      _$createCompetencyAssessmentDtoTheoryResultEnum_competent;

  /// Theory result
  @BuiltValueEnumConst(wireName: r'not_yet_competent')
  static const CreateCompetencyAssessmentDtoTheoryResultEnum notYetCompetent =
      _$createCompetencyAssessmentDtoTheoryResultEnum_notYetCompetent;

  /// Theory result
  @BuiltValueEnumConst(wireName: r'absent')
  static const CreateCompetencyAssessmentDtoTheoryResultEnum absent =
      _$createCompetencyAssessmentDtoTheoryResultEnum_absent;

  static Serializer<CreateCompetencyAssessmentDtoTheoryResultEnum>
  get serializer => _$createCompetencyAssessmentDtoTheoryResultEnumSerializer;

  const CreateCompetencyAssessmentDtoTheoryResultEnum._(String name)
    : super(name);

  static BuiltSet<CreateCompetencyAssessmentDtoTheoryResultEnum> get values =>
      _$createCompetencyAssessmentDtoTheoryResultEnumValues;
  static CreateCompetencyAssessmentDtoTheoryResultEnum valueOf(String name) =>
      _$createCompetencyAssessmentDtoTheoryResultEnumValueOf(name);
}

class CreateCompetencyAssessmentDtoPracticalResultEnum extends EnumClass {
  /// Practical result
  @BuiltValueEnumConst(wireName: r'competent')
  static const CreateCompetencyAssessmentDtoPracticalResultEnum competent =
      _$createCompetencyAssessmentDtoPracticalResultEnum_competent;

  /// Practical result
  @BuiltValueEnumConst(wireName: r'not_yet_competent')
  static const CreateCompetencyAssessmentDtoPracticalResultEnum
  notYetCompetent =
      _$createCompetencyAssessmentDtoPracticalResultEnum_notYetCompetent;

  /// Practical result
  @BuiltValueEnumConst(wireName: r'absent')
  static const CreateCompetencyAssessmentDtoPracticalResultEnum absent =
      _$createCompetencyAssessmentDtoPracticalResultEnum_absent;

  static Serializer<CreateCompetencyAssessmentDtoPracticalResultEnum>
  get serializer =>
      _$createCompetencyAssessmentDtoPracticalResultEnumSerializer;

  const CreateCompetencyAssessmentDtoPracticalResultEnum._(String name)
    : super(name);

  static BuiltSet<CreateCompetencyAssessmentDtoPracticalResultEnum>
  get values => _$createCompetencyAssessmentDtoPracticalResultEnumValues;
  static CreateCompetencyAssessmentDtoPracticalResultEnum valueOf(
    String name,
  ) => _$createCompetencyAssessmentDtoPracticalResultEnumValueOf(name);
}
