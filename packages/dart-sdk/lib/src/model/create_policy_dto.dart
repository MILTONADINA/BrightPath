//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_policy_dto.g.dart';

/// CreatePolicyDto
///
/// Properties:
/// * [organizationId] - Organization ID the policy belongs to
/// * [templateType] - Type of policy template
/// * [name] - Policy name
/// * [description] - Policy description
/// * [templateData] - Policy template data
@BuiltValue()
abstract class CreatePolicyDto
    implements Built<CreatePolicyDto, CreatePolicyDtoBuilder> {
  /// Organization ID the policy belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Type of policy template
  @BuiltValueField(wireName: r'template_type')
  String get templateType;

  /// Policy name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Policy description
  @BuiltValueField(wireName: r'description')
  String get description;

  /// Policy template data
  @BuiltValueField(wireName: r'template_data')
  JsonObject get templateData;

  CreatePolicyDto._();

  factory CreatePolicyDto([void updates(CreatePolicyDtoBuilder b)]) =
      _$CreatePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePolicyDto> get serializer =>
      _$CreatePolicyDtoSerializer();
}

class _$CreatePolicyDtoSerializer
    implements PrimitiveSerializer<CreatePolicyDto> {
  @override
  final Iterable<Type> types = const [CreatePolicyDto, _$CreatePolicyDto];

  @override
  final String wireName = r'CreatePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'template_type';
    yield serializers.serialize(
      object.templateType,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    yield r'template_data';
    yield serializers.serialize(
      object.templateData,
      specifiedType: const FullType(JsonObject),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePolicyDto object, {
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
    required CreatePolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'template_data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.templateData = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePolicyDtoBuilder();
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
