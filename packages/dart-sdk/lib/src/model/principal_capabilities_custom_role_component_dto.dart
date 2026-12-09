//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_capabilities_custom_role_component_dto.g.dart';

/// PrincipalCapabilitiesCustomRoleComponentDto
///
/// Properties:
/// * [operations]
/// * [purposes]
/// * [forbiddenPurposes]
@BuiltValue()
abstract class PrincipalCapabilitiesCustomRoleComponentDto
    implements
        Built<
          PrincipalCapabilitiesCustomRoleComponentDto,
          PrincipalCapabilitiesCustomRoleComponentDtoBuilder
        > {
  @BuiltValueField(wireName: r'operations')
  BuiltList<String> get operations;

  @BuiltValueField(wireName: r'purposes')
  BuiltList<String> get purposes;

  @BuiltValueField(wireName: r'forbidden_purposes')
  BuiltList<String> get forbiddenPurposes;

  PrincipalCapabilitiesCustomRoleComponentDto._();

  factory PrincipalCapabilitiesCustomRoleComponentDto([
    void updates(PrincipalCapabilitiesCustomRoleComponentDtoBuilder b),
  ]) = _$PrincipalCapabilitiesCustomRoleComponentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalCapabilitiesCustomRoleComponentDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalCapabilitiesCustomRoleComponentDto>
  get serializer => _$PrincipalCapabilitiesCustomRoleComponentDtoSerializer();
}

class _$PrincipalCapabilitiesCustomRoleComponentDtoSerializer
    implements
        PrimitiveSerializer<PrincipalCapabilitiesCustomRoleComponentDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalCapabilitiesCustomRoleComponentDto,
    _$PrincipalCapabilitiesCustomRoleComponentDto,
  ];

  @override
  final String wireName = r'PrincipalCapabilitiesCustomRoleComponentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalCapabilitiesCustomRoleComponentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operations';
    yield serializers.serialize(
      object.operations,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'purposes';
    yield serializers.serialize(
      object.purposes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'forbidden_purposes';
    yield serializers.serialize(
      object.forbiddenPurposes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalCapabilitiesCustomRoleComponentDto object, {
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
    required PrincipalCapabilitiesCustomRoleComponentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.operations.replace(valueDes);
          break;
        case r'purposes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.purposes.replace(valueDes);
          break;
        case r'forbidden_purposes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.forbiddenPurposes.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalCapabilitiesCustomRoleComponentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalCapabilitiesCustomRoleComponentDtoBuilder();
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
