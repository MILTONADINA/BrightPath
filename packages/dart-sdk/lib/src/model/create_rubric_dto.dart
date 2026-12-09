//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/create_rubric_criterion_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_rubric_dto.g.dart';

/// CreateRubricDto
///
/// Properties:
/// * [name] - Rubric name
/// * [description] - Rubric description
/// * [maxPoints] - Total max points for the rubric
/// * [isTemplate] - Whether this rubric is a reusable template
/// * [criteria] - Rubric criteria (max 100)
@BuiltValue()
abstract class CreateRubricDto
    implements Built<CreateRubricDto, CreateRubricDtoBuilder> {
  /// Rubric name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Rubric description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Total max points for the rubric
  @BuiltValueField(wireName: r'max_points')
  num get maxPoints;

  /// Whether this rubric is a reusable template
  @BuiltValueField(wireName: r'is_template')
  bool? get isTemplate;

  /// Rubric criteria (max 100)
  @BuiltValueField(wireName: r'criteria')
  BuiltList<CreateRubricCriterionDto>? get criteria;

  CreateRubricDto._();

  factory CreateRubricDto([void updates(CreateRubricDtoBuilder b)]) =
      _$CreateRubricDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateRubricDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateRubricDto> get serializer =>
      _$CreateRubricDtoSerializer();
}

class _$CreateRubricDtoSerializer
    implements PrimitiveSerializer<CreateRubricDto> {
  @override
  final Iterable<Type> types = const [CreateRubricDto, _$CreateRubricDto];

  @override
  final String wireName = r'CreateRubricDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateRubricDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    yield r'max_points';
    yield serializers.serialize(
      object.maxPoints,
      specifiedType: const FullType(num),
    );
    if (object.isTemplate != null) {
      yield r'is_template';
      yield serializers.serialize(
        object.isTemplate,
        specifiedType: const FullType(bool),
      );
    }
    if (object.criteria != null) {
      yield r'criteria';
      yield serializers.serialize(
        object.criteria,
        specifiedType: const FullType(BuiltList, [
          FullType(CreateRubricCriterionDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateRubricDto object, {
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
    required CreateRubricDtoBuilder result,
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
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'max_points':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxPoints = valueDes;
          break;
        case r'is_template':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isTemplate = valueDes;
          break;
        case r'criteria':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CreateRubricCriterionDto),
                    ]),
                  )
                  as BuiltList<CreateRubricCriterionDto>;
          result.criteria.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateRubricDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateRubricDtoBuilder();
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
