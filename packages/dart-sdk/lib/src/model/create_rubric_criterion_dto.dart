//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/create_rubric_level_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_rubric_criterion_dto.g.dart';

/// CreateRubricCriterionDto
///
/// Properties:
/// * [name] - Criterion name
/// * [description] - Criterion description
/// * [points] - Max points for this criterion
/// * [sortOrder] - Display order (0-based)
/// * [levels] - Performance levels (max 50)
@BuiltValue()
abstract class CreateRubricCriterionDto
    implements
        Built<CreateRubricCriterionDto, CreateRubricCriterionDtoBuilder> {
  /// Criterion name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Criterion description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Max points for this criterion
  @BuiltValueField(wireName: r'points')
  num get points;

  /// Display order (0-based)
  @BuiltValueField(wireName: r'sort_order')
  num get sortOrder;

  /// Performance levels (max 50)
  @BuiltValueField(wireName: r'levels')
  BuiltList<CreateRubricLevelDto> get levels;

  CreateRubricCriterionDto._();

  factory CreateRubricCriterionDto([
    void updates(CreateRubricCriterionDtoBuilder b),
  ]) = _$CreateRubricCriterionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateRubricCriterionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateRubricCriterionDto> get serializer =>
      _$CreateRubricCriterionDtoSerializer();
}

class _$CreateRubricCriterionDtoSerializer
    implements PrimitiveSerializer<CreateRubricCriterionDto> {
  @override
  final Iterable<Type> types = const [
    CreateRubricCriterionDto,
    _$CreateRubricCriterionDto,
  ];

  @override
  final String wireName = r'CreateRubricCriterionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateRubricCriterionDto object, {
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
    yield r'points';
    yield serializers.serialize(
      object.points,
      specifiedType: const FullType(num),
    );
    yield r'sort_order';
    yield serializers.serialize(
      object.sortOrder,
      specifiedType: const FullType(num),
    );
    yield r'levels';
    yield serializers.serialize(
      object.levels,
      specifiedType: const FullType(BuiltList, [
        FullType(CreateRubricLevelDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateRubricCriterionDto object, {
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
    required CreateRubricCriterionDtoBuilder result,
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
        case r'points':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.points = valueDes;
          break;
        case r'sort_order':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sortOrder = valueDes;
          break;
        case r'levels':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CreateRubricLevelDto),
                    ]),
                  )
                  as BuiltList<CreateRubricLevelDto>;
          result.levels.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateRubricCriterionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateRubricCriterionDtoBuilder();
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
