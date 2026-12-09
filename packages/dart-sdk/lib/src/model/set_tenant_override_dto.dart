//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'set_tenant_override_dto.g.dart';

/// SetTenantOverrideDto
///
/// Properties:
/// * [tenantId] - Tenant ID (defaults to the requesting user's tenant)
/// * [enabled] - Whether the feature should be enabled for this tenant
@BuiltValue()
abstract class SetTenantOverrideDto
    implements Built<SetTenantOverrideDto, SetTenantOverrideDtoBuilder> {
  /// Tenant ID (defaults to the requesting user's tenant)
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Whether the feature should be enabled for this tenant
  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  SetTenantOverrideDto._();

  factory SetTenantOverrideDto([void updates(SetTenantOverrideDtoBuilder b)]) =
      _$SetTenantOverrideDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SetTenantOverrideDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SetTenantOverrideDto> get serializer =>
      _$SetTenantOverrideDtoSerializer();
}

class _$SetTenantOverrideDtoSerializer
    implements PrimitiveSerializer<SetTenantOverrideDto> {
  @override
  final Iterable<Type> types = const [
    SetTenantOverrideDto,
    _$SetTenantOverrideDto,
  ];

  @override
  final String wireName = r'SetTenantOverrideDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SetTenantOverrideDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SetTenantOverrideDto object, {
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
    required SetTenantOverrideDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SetTenantOverrideDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SetTenantOverrideDtoBuilder();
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
