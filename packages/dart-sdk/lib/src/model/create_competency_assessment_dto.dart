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
/// * [competencyUnitId] - Competency unit ID
/// * [result] - Result
/// * [assessmentDate] - Assessment date
/// * [notes] - Notes
/// * [score] - Score (0-100)
@BuiltValue()
abstract class CreateCompetencyAssessmentDto implements Built<CreateCompetencyAssessmentDto, CreateCompetencyAssessmentDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Competency unit ID
  @BuiltValueField(wireName: r'competency_unit_id')
  String get competencyUnitId;

  /// Result
  @BuiltValueField(wireName: r'result')
  CreateCompetencyAssessmentDtoResultEnum? get result;
  // enum resultEnum {  competent,  not_yet_competent,  absent,  };

  /// Assessment date
  @BuiltValueField(wireName: r'assessment_date')
  String? get assessmentDate;

  /// Notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Score (0-100)
  @BuiltValueField(wireName: r'score')
  num? get score;

  CreateCompetencyAssessmentDto._();

  factory CreateCompetencyAssessmentDto([void updates(CreateCompetencyAssessmentDtoBuilder b)]) = _$CreateCompetencyAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCompetencyAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCompetencyAssessmentDto> get serializer => _$CreateCompetencyAssessmentDtoSerializer();
}

class _$CreateCompetencyAssessmentDtoSerializer implements PrimitiveSerializer<CreateCompetencyAssessmentDto> {
  @override
  final Iterable<Type> types = const [CreateCompetencyAssessmentDto, _$CreateCompetencyAssessmentDto];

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
    yield r'competency_unit_id';
    yield serializers.serialize(
      object.competencyUnitId,
      specifiedType: const FullType(String),
    );
    if (object.result != null) {
      yield r'result';
      yield serializers.serialize(
        object.result,
        specifiedType: const FullType(CreateCompetencyAssessmentDtoResultEnum),
      );
    }
    if (object.assessmentDate != null) {
      yield r'assessment_date';
      yield serializers.serialize(
        object.assessmentDate,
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
    if (object.score != null) {
      yield r'score';
      yield serializers.serialize(
        object.score,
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
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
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
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'competency_unit_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.competencyUnitId = valueDes;
          break;
        case r'result':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CreateCompetencyAssessmentDtoResultEnum),
          ) as CreateCompetencyAssessmentDtoResultEnum;
          result.result = valueDes;
          break;
        case r'assessment_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.assessmentDate = valueDes;
          break;
        case r'notes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.notes = valueDes;
          break;
        case r'score':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.score = valueDes;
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

class CreateCompetencyAssessmentDtoResultEnum extends EnumClass {

  /// Result
  @BuiltValueEnumConst(wireName: r'competent')
  static const CreateCompetencyAssessmentDtoResultEnum competent = _$createCompetencyAssessmentDtoResultEnum_competent;
  /// Result
  @BuiltValueEnumConst(wireName: r'not_yet_competent')
  static const CreateCompetencyAssessmentDtoResultEnum notYetCompetent = _$createCompetencyAssessmentDtoResultEnum_notYetCompetent;
  /// Result
  @BuiltValueEnumConst(wireName: r'absent')
  static const CreateCompetencyAssessmentDtoResultEnum absent = _$createCompetencyAssessmentDtoResultEnum_absent;

  static Serializer<CreateCompetencyAssessmentDtoResultEnum> get serializer => _$createCompetencyAssessmentDtoResultEnumSerializer;

  const CreateCompetencyAssessmentDtoResultEnum._(String name): super(name);

  static BuiltSet<CreateCompetencyAssessmentDtoResultEnum> get values => _$createCompetencyAssessmentDtoResultEnumValues;
  static CreateCompetencyAssessmentDtoResultEnum valueOf(String name) => _$createCompetencyAssessmentDtoResultEnumValueOf(name);
}

