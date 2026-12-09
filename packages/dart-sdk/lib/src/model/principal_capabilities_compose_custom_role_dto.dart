//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/principal_capabilities_custom_role_component_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_capabilities_compose_custom_role_dto.g.dart';

/// PrincipalCapabilitiesComposeCustomRoleDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
/// * [name]
/// * [components]
@BuiltValue()
abstract class PrincipalCapabilitiesComposeCustomRoleDto
    implements
        Built<
          PrincipalCapabilitiesComposeCustomRoleDto,
          PrincipalCapabilitiesComposeCustomRoleDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'components')
  BuiltList<PrincipalCapabilitiesCustomRoleComponentDto> get components;

  PrincipalCapabilitiesComposeCustomRoleDto._();

  factory PrincipalCapabilitiesComposeCustomRoleDto([
    void updates(PrincipalCapabilitiesComposeCustomRoleDtoBuilder b),
  ]) = _$PrincipalCapabilitiesComposeCustomRoleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalCapabilitiesComposeCustomRoleDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalCapabilitiesComposeCustomRoleDto> get serializer =>
      _$PrincipalCapabilitiesComposeCustomRoleDtoSerializer();
}

class _$PrincipalCapabilitiesComposeCustomRoleDtoSerializer
    implements PrimitiveSerializer<PrincipalCapabilitiesComposeCustomRoleDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalCapabilitiesComposeCustomRoleDto,
    _$PrincipalCapabilitiesComposeCustomRoleDto,
  ];

  @override
  final String wireName = r'PrincipalCapabilitiesComposeCustomRoleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalCapabilitiesComposeCustomRoleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'components';
    yield serializers.serialize(
      object.components,
      specifiedType: const FullType(BuiltList, [
        FullType(PrincipalCapabilitiesCustomRoleComponentDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalCapabilitiesComposeCustomRoleDto object, {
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
    required PrincipalCapabilitiesComposeCustomRoleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'components':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrincipalCapabilitiesCustomRoleComponentDto),
                    ]),
                  )
                  as BuiltList<PrincipalCapabilitiesCustomRoleComponentDto>;
          result.components.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalCapabilitiesComposeCustomRoleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalCapabilitiesComposeCustomRoleDtoBuilder();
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
