//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_competency_unit_dto.g.dart';

/// CreateCompetencyUnitDto
///
/// Properties:
/// * [programId] - Program ID
/// * [unitCode] - Unit code
/// * [unitTitle] - Unit title
/// * [description] - Description
/// * [theoryHours] - Theory hours
/// * [practicalHours] - Practical hours
/// * [totalHours] - Total hours
/// * [level] - Level (1-5)
/// * [isCore] - Whether the unit is core
/// * [learningOutcomes] - Learning outcomes
/// * [assessmentCriteria] - Assessment criteria
@BuiltValue()
abstract class CreateCompetencyUnitDto
    implements Built<CreateCompetencyUnitDto, CreateCompetencyUnitDtoBuilder> {
  /// Program ID
  @BuiltValueField(wireName: r'program_id')
  String get programId;

  /// Unit code
  @BuiltValueField(wireName: r'unit_code')
  String get unitCode;

  /// Unit title
  @BuiltValueField(wireName: r'unit_title')
  String get unitTitle;

  /// Description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Theory hours
  @BuiltValueField(wireName: r'theory_hours')
  num? get theoryHours;

  /// Practical hours
  @BuiltValueField(wireName: r'practical_hours')
  num? get practicalHours;

  /// Total hours
  @BuiltValueField(wireName: r'total_hours')
  num get totalHours;

  /// Level (1-5)
  @BuiltValueField(wireName: r'level')
  num get level;

  /// Whether the unit is core
  @BuiltValueField(wireName: r'is_core')
  bool? get isCore;

  /// Learning outcomes
  @BuiltValueField(wireName: r'learning_outcomes')
  String? get learningOutcomes;

  /// Assessment criteria
  @BuiltValueField(wireName: r'assessment_criteria')
  String? get assessmentCriteria;

  CreateCompetencyUnitDto._();

  factory CreateCompetencyUnitDto([
    void updates(CreateCompetencyUnitDtoBuilder b),
  ]) = _$CreateCompetencyUnitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCompetencyUnitDtoBuilder b) => b..isCore = true;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCompetencyUnitDto> get serializer =>
      _$CreateCompetencyUnitDtoSerializer();
}

class _$CreateCompetencyUnitDtoSerializer
    implements PrimitiveSerializer<CreateCompetencyUnitDto> {
  @override
  final Iterable<Type> types = const [
    CreateCompetencyUnitDto,
    _$CreateCompetencyUnitDto,
  ];

  @override
  final String wireName = r'CreateCompetencyUnitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCompetencyUnitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'program_id';
    yield serializers.serialize(
      object.programId,
      specifiedType: const FullType(String),
    );
    yield r'unit_code';
    yield serializers.serialize(
      object.unitCode,
      specifiedType: const FullType(String),
    );
    yield r'unit_title';
    yield serializers.serialize(
      object.unitTitle,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.theoryHours != null) {
      yield r'theory_hours';
      yield serializers.serialize(
        object.theoryHours,
        specifiedType: const FullType(num),
      );
    }
    if (object.practicalHours != null) {
      yield r'practical_hours';
      yield serializers.serialize(
        object.practicalHours,
        specifiedType: const FullType(num),
      );
    }
    yield r'total_hours';
    yield serializers.serialize(
      object.totalHours,
      specifiedType: const FullType(num),
    );
    yield r'level';
    yield serializers.serialize(
      object.level,
      specifiedType: const FullType(num),
    );
    if (object.isCore != null) {
      yield r'is_core';
      yield serializers.serialize(
        object.isCore,
        specifiedType: const FullType(bool),
      );
    }
    if (object.learningOutcomes != null) {
      yield r'learning_outcomes';
      yield serializers.serialize(
        object.learningOutcomes,
        specifiedType: const FullType(String),
      );
    }
    if (object.assessmentCriteria != null) {
      yield r'assessment_criteria';
      yield serializers.serialize(
        object.assessmentCriteria,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateCompetencyUnitDto object, {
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
    required CreateCompetencyUnitDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'program_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programId = valueDes;
          break;
        case r'unit_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitCode = valueDes;
          break;
        case r'unit_title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitTitle = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'theory_hours':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.theoryHours = valueDes;
          break;
        case r'practical_hours':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.practicalHours = valueDes;
          break;
        case r'total_hours':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalHours = valueDes;
          break;
        case r'level':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.level = valueDes;
          break;
        case r'is_core':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isCore = valueDes;
          break;
        case r'learning_outcomes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learningOutcomes = valueDes;
          break;
        case r'assessment_criteria':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentCriteria = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateCompetencyUnitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCompetencyUnitDtoBuilder();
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
