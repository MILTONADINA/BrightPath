//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_sms_template_dto.g.dart';

/// CreateSmsTemplateDto
///
/// Properties:
/// * [name] - Template name
/// * [category] - Template category
/// * [content] - Template body content
/// * [variables] - Template variables
/// * [isActive]
@BuiltValue()
abstract class CreateSmsTemplateDto
    implements Built<CreateSmsTemplateDto, CreateSmsTemplateDtoBuilder> {
  /// Template name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Template category
  @BuiltValueField(wireName: r'category')
  String? get category;

  /// Template body content
  @BuiltValueField(wireName: r'content')
  String get content;

  /// Template variables
  @BuiltValueField(wireName: r'variables')
  BuiltList<String>? get variables;

  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  CreateSmsTemplateDto._();

  factory CreateSmsTemplateDto([void updates(CreateSmsTemplateDtoBuilder b)]) =
      _$CreateSmsTemplateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateSmsTemplateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateSmsTemplateDto> get serializer =>
      _$CreateSmsTemplateDtoSerializer();
}

class _$CreateSmsTemplateDtoSerializer
    implements PrimitiveSerializer<CreateSmsTemplateDto> {
  @override
  final Iterable<Type> types = const [
    CreateSmsTemplateDto,
    _$CreateSmsTemplateDto,
  ];

  @override
  final String wireName = r'CreateSmsTemplateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateSmsTemplateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(String),
      );
    }
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(String),
    );
    if (object.variables != null) {
      yield r'variables';
      yield serializers.serialize(
        object.variables,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateSmsTemplateDto object, {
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
    required CreateSmsTemplateDtoBuilder result,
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
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        case r'content':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.content = valueDes;
          break;
        case r'variables':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.variables.replace(valueDes);
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateSmsTemplateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateSmsTemplateDtoBuilder();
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
