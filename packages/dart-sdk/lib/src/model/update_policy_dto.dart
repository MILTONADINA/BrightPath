//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_policy_dto.g.dart';

/// UpdatePolicyDto
///
/// Properties:
/// * [name] - Policy name
/// * [description] - Policy description
/// * [templateData] - Policy template data
@BuiltValue()
abstract class UpdatePolicyDto
    implements Built<UpdatePolicyDto, UpdatePolicyDtoBuilder> {
  /// Policy name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Policy description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Policy template data
  @BuiltValueField(wireName: r'template_data')
  JsonObject? get templateData;

  UpdatePolicyDto._();

  factory UpdatePolicyDto([void updates(UpdatePolicyDtoBuilder b)]) =
      _$UpdatePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdatePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdatePolicyDto> get serializer =>
      _$UpdatePolicyDtoSerializer();
}

class _$UpdatePolicyDtoSerializer
    implements PrimitiveSerializer<UpdatePolicyDto> {
  @override
  final Iterable<Type> types = const [UpdatePolicyDto, _$UpdatePolicyDto];

  @override
  final String wireName = r'UpdatePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdatePolicyDto object, {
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
    if (object.templateData != null) {
      yield r'template_data';
      yield serializers.serialize(
        object.templateData,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdatePolicyDto object, {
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
    required UpdatePolicyDtoBuilder result,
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
  UpdatePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdatePolicyDtoBuilder();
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
