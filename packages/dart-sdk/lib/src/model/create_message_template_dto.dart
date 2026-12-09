//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_message_template_dto.g.dart';

/// CreateMessageTemplateDto
///
/// Properties:
/// * [name]
/// * [type]
/// * [category]
/// * [subject]
/// * [body]
/// * [variables]
/// * [isDefault]
@BuiltValue()
abstract class CreateMessageTemplateDto
    implements
        Built<CreateMessageTemplateDto, CreateMessageTemplateDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'type')
  CreateMessageTemplateDtoTypeEnum get type;
  // enum typeEnum {  sms,  email,  whatsapp,  };

  @BuiltValueField(wireName: r'category')
  String? get category;

  @BuiltValueField(wireName: r'subject')
  String? get subject;

  @BuiltValueField(wireName: r'body')
  String get body;

  @BuiltValueField(wireName: r'variables')
  BuiltList<String>? get variables;

  @BuiltValueField(wireName: r'is_default')
  bool? get isDefault;

  CreateMessageTemplateDto._();

  factory CreateMessageTemplateDto([
    void updates(CreateMessageTemplateDtoBuilder b),
  ]) = _$CreateMessageTemplateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateMessageTemplateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateMessageTemplateDto> get serializer =>
      _$CreateMessageTemplateDtoSerializer();
}

class _$CreateMessageTemplateDtoSerializer
    implements PrimitiveSerializer<CreateMessageTemplateDto> {
  @override
  final Iterable<Type> types = const [
    CreateMessageTemplateDto,
    _$CreateMessageTemplateDto,
  ];

  @override
  final String wireName = r'CreateMessageTemplateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateMessageTemplateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(CreateMessageTemplateDtoTypeEnum),
    );
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(String),
      );
    }
    if (object.subject != null) {
      yield r'subject';
      yield serializers.serialize(
        object.subject,
        specifiedType: const FullType(String),
      );
    }
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    if (object.variables != null) {
      yield r'variables';
      yield serializers.serialize(
        object.variables,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.isDefault != null) {
      yield r'is_default';
      yield serializers.serialize(
        object.isDefault,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateMessageTemplateDto object, {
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
    required CreateMessageTemplateDtoBuilder result,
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
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateMessageTemplateDtoTypeEnum,
                    ),
                  )
                  as CreateMessageTemplateDtoTypeEnum;
          result.type = valueDes;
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
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subject = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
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
        case r'is_default':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isDefault = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateMessageTemplateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateMessageTemplateDtoBuilder();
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

class CreateMessageTemplateDtoTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sms')
  static const CreateMessageTemplateDtoTypeEnum sms =
      _$createMessageTemplateDtoTypeEnum_sms;
  @BuiltValueEnumConst(wireName: r'email')
  static const CreateMessageTemplateDtoTypeEnum email =
      _$createMessageTemplateDtoTypeEnum_email;
  @BuiltValueEnumConst(wireName: r'whatsapp')
  static const CreateMessageTemplateDtoTypeEnum whatsapp =
      _$createMessageTemplateDtoTypeEnum_whatsapp;

  static Serializer<CreateMessageTemplateDtoTypeEnum> get serializer =>
      _$createMessageTemplateDtoTypeEnumSerializer;

  const CreateMessageTemplateDtoTypeEnum._(String name) : super(name);

  static BuiltSet<CreateMessageTemplateDtoTypeEnum> get values =>
      _$createMessageTemplateDtoTypeEnumValues;
  static CreateMessageTemplateDtoTypeEnum valueOf(String name) =>
      _$createMessageTemplateDtoTypeEnumValueOf(name);
}
