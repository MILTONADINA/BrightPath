//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'submit_assessment_grades_dto.g.dart';

/// SubmitAssessmentGradesDto
///
/// Properties:
/// * [intentId] - Client intent id for this submit. Must equal the Idempotency-Key header. A replay with the same id returns the first committed response; the same id with a different body is refused by the idempotency layer.
/// * [baseVersion] - The assessment updated_at the teacher reviewed (assessment version). Required. A changed assessment is refused with 409 GRADE.STALE_BASE_VERSION.
/// * [gradesBaseVersion] - The latest updated_at across the assessment grades the teacher reviewed (grade version). Required. A changed grade is refused with 409 GRADE.STALE_BASE_VERSION.
@BuiltValue()
abstract class SubmitAssessmentGradesDto
    implements
        Built<SubmitAssessmentGradesDto, SubmitAssessmentGradesDtoBuilder> {
  /// Client intent id for this submit. Must equal the Idempotency-Key header. A replay with the same id returns the first committed response; the same id with a different body is refused by the idempotency layer.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The assessment updated_at the teacher reviewed (assessment version). Required. A changed assessment is refused with 409 GRADE.STALE_BASE_VERSION.
  @BuiltValueField(wireName: r'base_version')
  DateTime get baseVersion;

  /// The latest updated_at across the assessment grades the teacher reviewed (grade version). Required. A changed grade is refused with 409 GRADE.STALE_BASE_VERSION.
  @BuiltValueField(wireName: r'grades_base_version')
  DateTime get gradesBaseVersion;

  SubmitAssessmentGradesDto._();

  factory SubmitAssessmentGradesDto([
    void updates(SubmitAssessmentGradesDtoBuilder b),
  ]) = _$SubmitAssessmentGradesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubmitAssessmentGradesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubmitAssessmentGradesDto> get serializer =>
      _$SubmitAssessmentGradesDtoSerializer();
}

class _$SubmitAssessmentGradesDtoSerializer
    implements PrimitiveSerializer<SubmitAssessmentGradesDto> {
  @override
  final Iterable<Type> types = const [
    SubmitAssessmentGradesDto,
    _$SubmitAssessmentGradesDto,
  ];

  @override
  final String wireName = r'SubmitAssessmentGradesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubmitAssessmentGradesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(DateTime),
    );
    yield r'grades_base_version';
    yield serializers.serialize(
      object.gradesBaseVersion,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SubmitAssessmentGradesDto object, {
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
    required SubmitAssessmentGradesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.baseVersion = valueDes;
          break;
        case r'grades_base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.gradesBaseVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubmitAssessmentGradesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubmitAssessmentGradesDtoBuilder();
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
