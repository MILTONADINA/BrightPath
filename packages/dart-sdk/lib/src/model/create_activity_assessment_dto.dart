//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_activity_assessment_dto.g.dart';

/// CreateActivityAssessmentDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [activityType] - Type of activity being assessed
/// * [activityName] - Human-readable name of the activity (e.g. \"Block Tower\")
/// * [engagementLevel] - Child's engagement level during the activity
/// * [skillDemonstrated] - Skills the child demonstrated during the activity
/// * [observations] - Observations of the child's behaviour during the activity
/// * [notes] - Assessment notes
/// * [score] - Assessment score
/// * [assessmentDate] - Date of assessment in ISO 8601 format
@BuiltValue()
abstract class CreateActivityAssessmentDto
    implements
        Built<CreateActivityAssessmentDto, CreateActivityAssessmentDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Type of activity being assessed
  @BuiltValueField(wireName: r'activity_type')
  String get activityType;

  /// Human-readable name of the activity (e.g. \"Block Tower\")
  @BuiltValueField(wireName: r'activity_name')
  String? get activityName;

  /// Child's engagement level during the activity
  @BuiltValueField(wireName: r'engagement_level')
  CreateActivityAssessmentDtoEngagementLevelEnum? get engagementLevel;
  // enum engagementLevelEnum {  high,  moderate,  low,  disengaged,  };

  /// Skills the child demonstrated during the activity
  @BuiltValueField(wireName: r'skill_demonstrated')
  BuiltList<String>? get skillDemonstrated;

  /// Observations of the child's behaviour during the activity
  @BuiltValueField(wireName: r'observations')
  String? get observations;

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

  factory CreateActivityAssessmentDto([
    void updates(CreateActivityAssessmentDtoBuilder b),
  ]) = _$CreateActivityAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateActivityAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateActivityAssessmentDto> get serializer =>
      _$CreateActivityAssessmentDtoSerializer();
}

class _$CreateActivityAssessmentDtoSerializer
    implements PrimitiveSerializer<CreateActivityAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    CreateActivityAssessmentDto,
    _$CreateActivityAssessmentDto,
  ];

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
    if (object.activityName != null) {
      yield r'activity_name';
      yield serializers.serialize(
        object.activityName,
        specifiedType: const FullType(String),
      );
    }
    if (object.engagementLevel != null) {
      yield r'engagement_level';
      yield serializers.serialize(
        object.engagementLevel,
        specifiedType: const FullType(
          CreateActivityAssessmentDtoEngagementLevelEnum,
        ),
      );
    }
    if (object.skillDemonstrated != null) {
      yield r'skill_demonstrated';
      yield serializers.serialize(
        object.skillDemonstrated,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.observations != null) {
      yield r'observations';
      yield serializers.serialize(
        object.observations,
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
    required CreateActivityAssessmentDtoBuilder result,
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
        case r'activity_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activityType = valueDes;
          break;
        case r'activity_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activityName = valueDes;
          break;
        case r'engagement_level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateActivityAssessmentDtoEngagementLevelEnum,
                    ),
                  )
                  as CreateActivityAssessmentDtoEngagementLevelEnum;
          result.engagementLevel = valueDes;
          break;
        case r'skill_demonstrated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.skillDemonstrated.replace(valueDes);
          break;
        case r'observations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.observations = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'score':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.score = valueDes;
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

class CreateActivityAssessmentDtoEngagementLevelEnum extends EnumClass {
  /// Child's engagement level during the activity
  @BuiltValueEnumConst(wireName: r'high')
  static const CreateActivityAssessmentDtoEngagementLevelEnum high =
      _$createActivityAssessmentDtoEngagementLevelEnum_high;

  /// Child's engagement level during the activity
  @BuiltValueEnumConst(wireName: r'moderate')
  static const CreateActivityAssessmentDtoEngagementLevelEnum moderate =
      _$createActivityAssessmentDtoEngagementLevelEnum_moderate;

  /// Child's engagement level during the activity
  @BuiltValueEnumConst(wireName: r'low')
  static const CreateActivityAssessmentDtoEngagementLevelEnum low =
      _$createActivityAssessmentDtoEngagementLevelEnum_low;

  /// Child's engagement level during the activity
  @BuiltValueEnumConst(wireName: r'disengaged')
  static const CreateActivityAssessmentDtoEngagementLevelEnum disengaged =
      _$createActivityAssessmentDtoEngagementLevelEnum_disengaged;

  static Serializer<CreateActivityAssessmentDtoEngagementLevelEnum>
  get serializer => _$createActivityAssessmentDtoEngagementLevelEnumSerializer;

  const CreateActivityAssessmentDtoEngagementLevelEnum._(String name)
    : super(name);

  static BuiltSet<CreateActivityAssessmentDtoEngagementLevelEnum> get values =>
      _$createActivityAssessmentDtoEngagementLevelEnumValues;
  static CreateActivityAssessmentDtoEngagementLevelEnum valueOf(String name) =>
      _$createActivityAssessmentDtoEngagementLevelEnumValueOf(name);
}
