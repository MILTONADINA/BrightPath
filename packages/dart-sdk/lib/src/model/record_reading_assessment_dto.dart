//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_reading_assessment_dto.g.dart';

/// RecordReadingAssessmentDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [readingLevel] - Reading level
/// * [fluencyScore] - Fluency score
/// * [comprehensionScore] - Comprehension score
/// * [assessmentDate] - Assessment date in ISO 8601 format
/// * [notes] - Additional notes
@BuiltValue()
abstract class RecordReadingAssessmentDto implements Built<RecordReadingAssessmentDto, RecordReadingAssessmentDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Reading level
  @BuiltValueField(wireName: r'reading_level')
  String get readingLevel;

  /// Fluency score
  @BuiltValueField(wireName: r'fluency_score')
  num? get fluencyScore;

  /// Comprehension score
  @BuiltValueField(wireName: r'comprehension_score')
  num? get comprehensionScore;

  /// Assessment date in ISO 8601 format
  @BuiltValueField(wireName: r'assessment_date')
  String? get assessmentDate;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  RecordReadingAssessmentDto._();

  factory RecordReadingAssessmentDto([void updates(RecordReadingAssessmentDtoBuilder b)]) = _$RecordReadingAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordReadingAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordReadingAssessmentDto> get serializer => _$RecordReadingAssessmentDtoSerializer();
}

class _$RecordReadingAssessmentDtoSerializer implements PrimitiveSerializer<RecordReadingAssessmentDto> {
  @override
  final Iterable<Type> types = const [RecordReadingAssessmentDto, _$RecordReadingAssessmentDto];

  @override
  final String wireName = r'RecordReadingAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordReadingAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'reading_level';
    yield serializers.serialize(
      object.readingLevel,
      specifiedType: const FullType(String),
    );
    if (object.fluencyScore != null) {
      yield r'fluency_score';
      yield serializers.serialize(
        object.fluencyScore,
        specifiedType: const FullType(num),
      );
    }
    if (object.comprehensionScore != null) {
      yield r'comprehension_score';
      yield serializers.serialize(
        object.comprehensionScore,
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
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordReadingAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RecordReadingAssessmentDtoBuilder result,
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
        case r'reading_level':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.readingLevel = valueDes;
          break;
        case r'fluency_score':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.fluencyScore = valueDes;
          break;
        case r'comprehension_score':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.comprehensionScore = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordReadingAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordReadingAssessmentDtoBuilder();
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

