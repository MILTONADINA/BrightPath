//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_communication_template_dto.g.dart';

/// CreateCommunicationTemplateDto
///
/// Properties:
/// * [templateName]
/// * [templateType]
/// * [subjectTemplate]
/// * [bodyTemplate]
/// * [variables]
/// * [defaultChannels]
/// * [requiresApproval]
/// * [isActive]
@BuiltValue()
abstract class CreateCommunicationTemplateDto
    implements
        Built<
          CreateCommunicationTemplateDto,
          CreateCommunicationTemplateDtoBuilder
        > {
  @BuiltValueField(wireName: r'template_name')
  String get templateName;

  @BuiltValueField(wireName: r'template_type')
  String get templateType;

  @BuiltValueField(wireName: r'subject_template')
  String? get subjectTemplate;

  @BuiltValueField(wireName: r'body_template')
  String get bodyTemplate;

  @BuiltValueField(wireName: r'variables')
  BuiltList<String>? get variables;

  @BuiltValueField(wireName: r'default_channels')
  BuiltList<String> get defaultChannels;

  @BuiltValueField(wireName: r'requires_approval')
  bool? get requiresApproval;

  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  CreateCommunicationTemplateDto._();

  factory CreateCommunicationTemplateDto([
    void updates(CreateCommunicationTemplateDtoBuilder b),
  ]) = _$CreateCommunicationTemplateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCommunicationTemplateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCommunicationTemplateDto> get serializer =>
      _$CreateCommunicationTemplateDtoSerializer();
}

class _$CreateCommunicationTemplateDtoSerializer
    implements PrimitiveSerializer<CreateCommunicationTemplateDto> {
  @override
  final Iterable<Type> types = const [
    CreateCommunicationTemplateDto,
    _$CreateCommunicationTemplateDto,
  ];

  @override
  final String wireName = r'CreateCommunicationTemplateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCommunicationTemplateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'template_name';
    yield serializers.serialize(
      object.templateName,
      specifiedType: const FullType(String),
    );
    yield r'template_type';
    yield serializers.serialize(
      object.templateType,
      specifiedType: const FullType(String),
    );
    if (object.subjectTemplate != null) {
      yield r'subject_template';
      yield serializers.serialize(
        object.subjectTemplate,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'body_template';
    yield serializers.serialize(
      object.bodyTemplate,
      specifiedType: const FullType(String),
    );
    if (object.variables != null) {
      yield r'variables';
      yield serializers.serialize(
        object.variables,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    yield r'default_channels';
    yield serializers.serialize(
      object.defaultChannels,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.requiresApproval != null) {
      yield r'requires_approval';
      yield serializers.serialize(
        object.requiresApproval,
        specifiedType: const FullType(bool),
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
    CreateCommunicationTemplateDto object, {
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
    required CreateCommunicationTemplateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'template_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.templateName = valueDes;
          break;
        case r'template_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.templateType = valueDes;
          break;
        case r'subject_template':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.subjectTemplate = valueDes;
          break;
        case r'body_template':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bodyTemplate = valueDes;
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
        case r'default_channels':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.defaultChannels.replace(valueDes);
          break;
        case r'requires_approval':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.requiresApproval = valueDes;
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
  CreateCommunicationTemplateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCommunicationTemplateDtoBuilder();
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
