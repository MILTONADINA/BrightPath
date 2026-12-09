//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_sms_template_dto.g.dart';

/// UpdateSmsTemplateDto
///
/// Properties:
/// * [name]
/// * [category]
/// * [content]
/// * [isActive]
@BuiltValue()
abstract class UpdateSmsTemplateDto
    implements Built<UpdateSmsTemplateDto, UpdateSmsTemplateDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'category')
  String? get category;

  @BuiltValueField(wireName: r'content')
  String? get content;

  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  UpdateSmsTemplateDto._();

  factory UpdateSmsTemplateDto([void updates(UpdateSmsTemplateDtoBuilder b)]) =
      _$UpdateSmsTemplateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateSmsTemplateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateSmsTemplateDto> get serializer =>
      _$UpdateSmsTemplateDtoSerializer();
}

class _$UpdateSmsTemplateDtoSerializer
    implements PrimitiveSerializer<UpdateSmsTemplateDto> {
  @override
  final Iterable<Type> types = const [
    UpdateSmsTemplateDto,
    _$UpdateSmsTemplateDto,
  ];

  @override
  final String wireName = r'UpdateSmsTemplateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateSmsTemplateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(String),
      );
    }
    if (object.content != null) {
      yield r'content';
      yield serializers.serialize(
        object.content,
        specifiedType: const FullType(String),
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
    UpdateSmsTemplateDto object, {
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
    required UpdateSmsTemplateDtoBuilder result,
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
  UpdateSmsTemplateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateSmsTemplateDtoBuilder();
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
