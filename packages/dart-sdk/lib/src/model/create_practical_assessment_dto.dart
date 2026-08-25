//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_practical_assessment_dto.g.dart';

/// CreatePracticalAssessmentDto
///
/// Properties:
/// * [name] - Assessment name
/// * [subject] - Subject name
/// * [description] - Assessment description
/// * [maxScore] - Maximum score
/// * [dueDate] - Due date in ISO 8601 format
/// * [skillsAssessed] - Skills assessed
@BuiltValue()
abstract class CreatePracticalAssessmentDto
    implements
        Built<
          CreatePracticalAssessmentDto,
          CreatePracticalAssessmentDtoBuilder
        > {
  /// Assessment name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Subject name
  @BuiltValueField(wireName: r'subject')
  String get subject;

  /// Assessment description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Maximum score
  @BuiltValueField(wireName: r'max_score')
  num? get maxScore;

  /// Due date in ISO 8601 format
  @BuiltValueField(wireName: r'due_date')
  String? get dueDate;

  /// Skills assessed
  @BuiltValueField(wireName: r'skills_assessed')
  BuiltList<String>? get skillsAssessed;

  CreatePracticalAssessmentDto._();

  factory CreatePracticalAssessmentDto([
    void updates(CreatePracticalAssessmentDtoBuilder b),
  ]) = _$CreatePracticalAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePracticalAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePracticalAssessmentDto> get serializer =>
      _$CreatePracticalAssessmentDtoSerializer();
}

class _$CreatePracticalAssessmentDtoSerializer
    implements PrimitiveSerializer<CreatePracticalAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    CreatePracticalAssessmentDto,
    _$CreatePracticalAssessmentDto,
  ];

  @override
  final String wireName = r'CreatePracticalAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePracticalAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'subject';
    yield serializers.serialize(
      object.subject,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.maxScore != null) {
      yield r'max_score';
      yield serializers.serialize(
        object.maxScore,
        specifiedType: const FullType(num),
      );
    }
    if (object.dueDate != null) {
      yield r'due_date';
      yield serializers.serialize(
        object.dueDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.skillsAssessed != null) {
      yield r'skills_assessed';
      yield serializers.serialize(
        object.skillsAssessed,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePracticalAssessmentDto object, {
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
    required CreatePracticalAssessmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subject = valueDes;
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
        case r'max_score':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxScore = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dueDate = valueDes;
          break;
        case r'skills_assessed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.skillsAssessed.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePracticalAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePracticalAssessmentDtoBuilder();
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
