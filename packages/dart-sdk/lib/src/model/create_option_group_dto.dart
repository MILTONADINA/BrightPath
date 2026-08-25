//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_option_group_dto.g.dart';

/// CreateOptionGroupDto
///
/// Properties:
/// * [name]
/// * [description]
/// * [minSelections]
/// * [maxSelections]
/// * [applicableLevels]
@BuiltValue()
abstract class CreateOptionGroupDto
    implements Built<CreateOptionGroupDto, CreateOptionGroupDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'min_selections')
  num get minSelections;

  @BuiltValueField(wireName: r'max_selections')
  num get maxSelections;

  @BuiltValueField(wireName: r'applicable_levels')
  BuiltList<String> get applicableLevels;

  CreateOptionGroupDto._();

  factory CreateOptionGroupDto([void updates(CreateOptionGroupDtoBuilder b)]) =
      _$CreateOptionGroupDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateOptionGroupDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateOptionGroupDto> get serializer =>
      _$CreateOptionGroupDtoSerializer();
}

class _$CreateOptionGroupDtoSerializer
    implements PrimitiveSerializer<CreateOptionGroupDto> {
  @override
  final Iterable<Type> types = const [
    CreateOptionGroupDto,
    _$CreateOptionGroupDto,
  ];

  @override
  final String wireName = r'CreateOptionGroupDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateOptionGroupDto object, {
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
    yield r'min_selections';
    yield serializers.serialize(
      object.minSelections,
      specifiedType: const FullType(num),
    );
    yield r'max_selections';
    yield serializers.serialize(
      object.maxSelections,
      specifiedType: const FullType(num),
    );
    yield r'applicable_levels';
    yield serializers.serialize(
      object.applicableLevels,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateOptionGroupDto object, {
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
    required CreateOptionGroupDtoBuilder result,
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
        case r'min_selections':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.minSelections = valueDes;
          break;
        case r'max_selections':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxSelections = valueDes;
          break;
        case r'applicable_levels':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.applicableLevels.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateOptionGroupDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateOptionGroupDtoBuilder();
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
