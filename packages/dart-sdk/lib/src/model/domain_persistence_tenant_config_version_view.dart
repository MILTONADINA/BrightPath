//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'domain_persistence_tenant_config_version_view.g.dart';

/// DomainPersistenceTenantConfigVersionView
///
/// Properties:
/// * [key]
/// * [organizationId]
/// * [version]
/// * [schemaVersion]
/// * [effectiveFrom]
/// * [value] - Validated override value
@BuiltValue()
abstract class DomainPersistenceTenantConfigVersionView
    implements
        Built<
          DomainPersistenceTenantConfigVersionView,
          DomainPersistenceTenantConfigVersionViewBuilder
        > {
  @BuiltValueField(wireName: r'key')
  String get key;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'schema_version')
  num get schemaVersion;

  @BuiltValueField(wireName: r'effective_from')
  Date get effectiveFrom;

  /// Validated override value
  @BuiltValueField(wireName: r'value')
  JsonObject get value;

  DomainPersistenceTenantConfigVersionView._();

  factory DomainPersistenceTenantConfigVersionView([
    void updates(DomainPersistenceTenantConfigVersionViewBuilder b),
  ]) = _$DomainPersistenceTenantConfigVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DomainPersistenceTenantConfigVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DomainPersistenceTenantConfigVersionView> get serializer =>
      _$DomainPersistenceTenantConfigVersionViewSerializer();
}

class _$DomainPersistenceTenantConfigVersionViewSerializer
    implements PrimitiveSerializer<DomainPersistenceTenantConfigVersionView> {
  @override
  final Iterable<Type> types = const [
    DomainPersistenceTenantConfigVersionView,
    _$DomainPersistenceTenantConfigVersionView,
  ];

  @override
  final String wireName = r'DomainPersistenceTenantConfigVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DomainPersistenceTenantConfigVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'key';
    yield serializers.serialize(
      object.key,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(Date),
    );
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(JsonObject),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DomainPersistenceTenantConfigVersionView object, {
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
    required DomainPersistenceTenantConfigVersionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.key = valueDes;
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'schema_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.schemaVersion = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.effectiveFrom = valueDes;
          break;
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.value = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DomainPersistenceTenantConfigVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DomainPersistenceTenantConfigVersionViewBuilder();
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
