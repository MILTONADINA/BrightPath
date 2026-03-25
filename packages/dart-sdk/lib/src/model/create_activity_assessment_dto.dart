//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_activity_assessment_dto.g.dart';

/// CreateActivityAssessmentDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [activityType] - Type of activity being assessed
/// * [notes] - Assessment notes
/// * [score] - Assessment score
/// * [assessmentDate] - Date of assessment in ISO 8601 format
@BuiltValue()
abstract class CreateActivityAssessmentDto implements Built<CreateActivityAssessmentDto, CreateActivityAssessmentDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Type of activity being assessed
  @BuiltValueField(wireName: r'activity_type')
  String get activityType;

  /// Assessment notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Assessment score
  @BuiltValueField(wireName: r'score')
  num? get score;

  /// Date of assessment in ISO 8601 format
  @BuiltValueField(wireName: r'assessment_date')
  String? get assessmentDate;

  CreateActivityAssessmentDto._();

  factory CreateActivityAssessmentDto([void updates(CreateActivityAssessmentDtoBuilder b)]) = _$CreateActivityAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateActivityAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateActivityAssessmentDto> get serializer => _$CreateActivityAssessmentDtoSerializer();
}

class _$CreateActivityAssessmentDtoSerializer implements PrimitiveSerializer<CreateActivityAssessmentDto> {
  @override
  final Iterable<Type> types = const [CreateActivityAssessmentDto, _$CreateActivityAssessmentDto];

  @override
  final String wireName = r'CreateActivityAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateActivityAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'activity_type';
    yield serializers.serialize(
      object.activityType,
      specifiedType: const FullType(String),
    );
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
    if (object.assessmentDate != null) {
      yield r'assessment_date';
      yield serializers.serialize(
        object.assessmentDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateActivityAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateActivityAssessmentDtoBuilder result,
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
        case r'activity_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.activityType = valueDes;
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
        case r'assessment_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.assessmentDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateActivityAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateActivityAssessmentDtoBuilder();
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

