//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'domain_persistence_put_tenant_config_dto.g.dart';

/// DomainPersistencePutTenantConfigDto
///
/// Properties:
/// * [value] - Override value, validated by the key registry
/// * [baseVersion] - Version the caller read (0 when none exists)
/// * [organizationId] - Leaf school (organization) of the override
/// * [intentId]
@BuiltValue()
abstract class DomainPersistencePutTenantConfigDto
    implements
        Built<
          DomainPersistencePutTenantConfigDto,
          DomainPersistencePutTenantConfigDtoBuilder
        > {
  /// Override value, validated by the key registry
  @BuiltValueField(wireName: r'value')
  JsonObject get value;

  /// Version the caller read (0 when none exists)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Leaf school (organization) of the override
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DomainPersistencePutTenantConfigDto._();

  factory DomainPersistencePutTenantConfigDto([
    void updates(DomainPersistencePutTenantConfigDtoBuilder b),
  ]) = _$DomainPersistencePutTenantConfigDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DomainPersistencePutTenantConfigDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DomainPersistencePutTenantConfigDto> get serializer =>
      _$DomainPersistencePutTenantConfigDtoSerializer();
}

class _$DomainPersistencePutTenantConfigDtoSerializer
    implements PrimitiveSerializer<DomainPersistencePutTenantConfigDto> {
  @override
  final Iterable<Type> types = const [
    DomainPersistencePutTenantConfigDto,
    _$DomainPersistencePutTenantConfigDto,
  ];

  @override
  final String wireName = r'DomainPersistencePutTenantConfigDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DomainPersistencePutTenantConfigDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(JsonObject),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DomainPersistencePutTenantConfigDto object, {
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
    required DomainPersistencePutTenantConfigDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.value = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DomainPersistencePutTenantConfigDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DomainPersistencePutTenantConfigDtoBuilder();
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
