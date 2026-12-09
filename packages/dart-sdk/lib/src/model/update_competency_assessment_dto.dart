//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_competency_assessment_dto.g.dart';

/// UpdateCompetencyAssessmentDto
///
/// Properties:
/// * [theoryResult] - Theory result
/// * [practicalResult] - Practical result
/// * [assessmentDate] - Assessment date
/// * [feedback] - Assessor feedback
@BuiltValue()
abstract class UpdateCompetencyAssessmentDto
    implements
        Built<
          UpdateCompetencyAssessmentDto,
          UpdateCompetencyAssessmentDtoBuilder
        > {
  /// Theory result
  @BuiltValueField(wireName: r'theory_result')
  UpdateCompetencyAssessmentDtoTheoryResultEnum? get theoryResult;
  // enum theoryResultEnum {  competent,  not_yet_competent,  absent,  };

  /// Practical result
  @BuiltValueField(wireName: r'practical_result')
  UpdateCompetencyAssessmentDtoPracticalResultEnum? get practicalResult;
  // enum practicalResultEnum {  competent,  not_yet_competent,  absent,  };

  /// Assessment date
  @BuiltValueField(wireName: r'assessment_date')
  String? get assessmentDate;

  /// Assessor feedback
  @BuiltValueField(wireName: r'feedback')
  String? get feedback;

  UpdateCompetencyAssessmentDto._();

  factory UpdateCompetencyAssessmentDto([
    void updates(UpdateCompetencyAssessmentDtoBuilder b),
  ]) = _$UpdateCompetencyAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateCompetencyAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateCompetencyAssessmentDto> get serializer =>
      _$UpdateCompetencyAssessmentDtoSerializer();
}

class _$UpdateCompetencyAssessmentDtoSerializer
    implements PrimitiveSerializer<UpdateCompetencyAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    UpdateCompetencyAssessmentDto,
    _$UpdateCompetencyAssessmentDto,
  ];

  @override
  final String wireName = r'UpdateCompetencyAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateCompetencyAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.theoryResult != null) {
      yield r'theory_result';
      yield serializers.serialize(
        object.theoryResult,
        specifiedType: const FullType(
          UpdateCompetencyAssessmentDtoTheoryResultEnum,
        ),
      );
    }
    if (object.practicalResult != null) {
      yield r'practical_result';
      yield serializers.serialize(
        object.practicalResult,
        specifiedType: const FullType(
          UpdateCompetencyAssessmentDtoPracticalResultEnum,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateCompetencyAssessmentDto object, {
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
    required UpdateCompetencyAssessmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'theory_result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateCompetencyAssessmentDtoTheoryResultEnum,
                    ),
                  )
                  as UpdateCompetencyAssessmentDtoTheoryResultEnum;
          result.theoryResult = valueDes;
          break;
        case r'practical_result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateCompetencyAssessmentDtoPracticalResultEnum,
                    ),
                  )
                  as UpdateCompetencyAssessmentDtoPracticalResultEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateCompetencyAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateCompetencyAssessmentDtoBuilder();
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

class UpdateCompetencyAssessmentDtoTheoryResultEnum extends EnumClass {
  /// Theory result
  @BuiltValueEnumConst(wireName: r'competent')
  static const UpdateCompetencyAssessmentDtoTheoryResultEnum competent =
      _$updateCompetencyAssessmentDtoTheoryResultEnum_competent;

  /// Theory result
  @BuiltValueEnumConst(wireName: r'not_yet_competent')
  static const UpdateCompetencyAssessmentDtoTheoryResultEnum notYetCompetent =
      _$updateCompetencyAssessmentDtoTheoryResultEnum_notYetCompetent;

  /// Theory result
  @BuiltValueEnumConst(wireName: r'absent')
  static const UpdateCompetencyAssessmentDtoTheoryResultEnum absent =
      _$updateCompetencyAssessmentDtoTheoryResultEnum_absent;

  static Serializer<UpdateCompetencyAssessmentDtoTheoryResultEnum>
  get serializer => _$updateCompetencyAssessmentDtoTheoryResultEnumSerializer;

  const UpdateCompetencyAssessmentDtoTheoryResultEnum._(String name)
    : super(name);

  static BuiltSet<UpdateCompetencyAssessmentDtoTheoryResultEnum> get values =>
      _$updateCompetencyAssessmentDtoTheoryResultEnumValues;
  static UpdateCompetencyAssessmentDtoTheoryResultEnum valueOf(String name) =>
      _$updateCompetencyAssessmentDtoTheoryResultEnumValueOf(name);
}

class UpdateCompetencyAssessmentDtoPracticalResultEnum extends EnumClass {
  /// Practical result
  @BuiltValueEnumConst(wireName: r'competent')
  static const UpdateCompetencyAssessmentDtoPracticalResultEnum competent =
      _$updateCompetencyAssessmentDtoPracticalResultEnum_competent;

  /// Practical result
  @BuiltValueEnumConst(wireName: r'not_yet_competent')
  static const UpdateCompetencyAssessmentDtoPracticalResultEnum
  notYetCompetent =
      _$updateCompetencyAssessmentDtoPracticalResultEnum_notYetCompetent;

  /// Practical result
  @BuiltValueEnumConst(wireName: r'absent')
  static const UpdateCompetencyAssessmentDtoPracticalResultEnum absent =
      _$updateCompetencyAssessmentDtoPracticalResultEnum_absent;

  static Serializer<UpdateCompetencyAssessmentDtoPracticalResultEnum>
  get serializer =>
      _$updateCompetencyAssessmentDtoPracticalResultEnumSerializer;

  const UpdateCompetencyAssessmentDtoPracticalResultEnum._(String name)
    : super(name);

  static BuiltSet<UpdateCompetencyAssessmentDtoPracticalResultEnum>
  get values => _$updateCompetencyAssessmentDtoPracticalResultEnumValues;
  static UpdateCompetencyAssessmentDtoPracticalResultEnum valueOf(
    String name,
  ) => _$updateCompetencyAssessmentDtoPracticalResultEnumValueOf(name);
}
