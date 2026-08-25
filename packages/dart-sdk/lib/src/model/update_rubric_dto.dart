//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_rubric_dto.g.dart';

/// UpdateRubricDto
///
/// Properties:
/// * [name] - Rubric name
/// * [description] - Rubric description
/// * [maxPoints] - Total max points for the rubric
/// * [isTemplate] - Whether this rubric is a reusable template
@BuiltValue()
abstract class UpdateRubricDto
    implements Built<UpdateRubricDto, UpdateRubricDtoBuilder> {
  /// Rubric name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Rubric description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Total max points for the rubric
  @BuiltValueField(wireName: r'max_points')
  num? get maxPoints;

  /// Whether this rubric is a reusable template
  @BuiltValueField(wireName: r'is_template')
  bool? get isTemplate;

  UpdateRubricDto._();

  factory UpdateRubricDto([void updates(UpdateRubricDtoBuilder b)]) =
      _$UpdateRubricDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateRubricDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateRubricDto> get serializer =>
      _$UpdateRubricDtoSerializer();
}

class _$UpdateRubricDtoSerializer
    implements PrimitiveSerializer<UpdateRubricDto> {
  @override
  final Iterable<Type> types = const [UpdateRubricDto, _$UpdateRubricDto];

  @override
  final String wireName = r'UpdateRubricDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateRubricDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.maxPoints != null) {
      yield r'max_points';
      yield serializers.serialize(
        object.maxPoints,
        specifiedType: const FullType(num),
      );
    }
    if (object.isTemplate != null) {
      yield r'is_template';
      yield serializers.serialize(
        object.isTemplate,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateRubricDto object, {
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
    required UpdateRubricDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateRubricDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateRubricDtoBuilder();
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
