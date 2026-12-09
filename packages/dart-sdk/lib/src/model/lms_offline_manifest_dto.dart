//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_manifest_dto.g.dart';

/// LmsOfflineManifestDto
///
/// Properties:
/// * [authorizationId]
/// * [leaseId]
/// * [organizationId]
/// * [resourceKind]
/// * [resourceId]
/// * [resourceVersion]
/// * [deviceId]
/// * [dataClass]
/// * [byteBound]
/// * [itemBound]
/// * [expiresAt]
/// * [integrityHash]
/// * [custodyKeyRef]
/// * [revocationRuleRef]
/// * [recoveryRuleRef]
@BuiltValue()
abstract class LmsOfflineManifestDto
    implements Built<LmsOfflineManifestDto, LmsOfflineManifestDtoBuilder> {
  @BuiltValueField(wireName: r'authorization_id')
  String get authorizationId;

  @BuiltValueField(wireName: r'lease_id')
  String get leaseId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'resource_kind')
  String get resourceKind;

  @BuiltValueField(wireName: r'resource_id')
  String get resourceId;

  @BuiltValueField(wireName: r'resource_version')
  String get resourceVersion;

  @BuiltValueField(wireName: r'device_id')
  String get deviceId;

  @BuiltValueField(wireName: r'data_class')
  String get dataClass;

  @BuiltValueField(wireName: r'byte_bound')
  num get byteBound;

  @BuiltValueField(wireName: r'item_bound')
  num get itemBound;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'integrity_hash')
  String get integrityHash;

  @BuiltValueField(wireName: r'custody_key_ref')
  String get custodyKeyRef;

  @BuiltValueField(wireName: r'revocation_rule_ref')
  String get revocationRuleRef;

  @BuiltValueField(wireName: r'recovery_rule_ref')
  String get recoveryRuleRef;

  LmsOfflineManifestDto._();

  factory LmsOfflineManifestDto([
    void updates(LmsOfflineManifestDtoBuilder b),
  ]) = _$LmsOfflineManifestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflineManifestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflineManifestDto> get serializer =>
      _$LmsOfflineManifestDtoSerializer();
}

class _$LmsOfflineManifestDtoSerializer
    implements PrimitiveSerializer<LmsOfflineManifestDto> {
  @override
  final Iterable<Type> types = const [
    LmsOfflineManifestDto,
    _$LmsOfflineManifestDto,
  ];

  @override
  final String wireName = r'LmsOfflineManifestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflineManifestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'authorization_id';
    yield serializers.serialize(
      object.authorizationId,
      specifiedType: const FullType(String),
    );
    yield r'lease_id';
    yield serializers.serialize(
      object.leaseId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'resource_kind';
    yield serializers.serialize(
      object.resourceKind,
      specifiedType: const FullType(String),
    );
    yield r'resource_id';
    yield serializers.serialize(
      object.resourceId,
      specifiedType: const FullType(String),
    );
    yield r'resource_version';
    yield serializers.serialize(
      object.resourceVersion,
      specifiedType: const FullType(String),
    );
    yield r'device_id';
    yield serializers.serialize(
      object.deviceId,
      specifiedType: const FullType(String),
    );
    yield r'data_class';
    yield serializers.serialize(
      object.dataClass,
      specifiedType: const FullType(String),
    );
    yield r'byte_bound';
    yield serializers.serialize(
      object.byteBound,
      specifiedType: const FullType(num),
    );
    yield r'item_bound';
    yield serializers.serialize(
      object.itemBound,
      specifiedType: const FullType(num),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'integrity_hash';
    yield serializers.serialize(
      object.integrityHash,
      specifiedType: const FullType(String),
    );
    yield r'custody_key_ref';
    yield serializers.serialize(
      object.custodyKeyRef,
      specifiedType: const FullType(String),
    );
    yield r'revocation_rule_ref';
    yield serializers.serialize(
      object.revocationRuleRef,
      specifiedType: const FullType(String),
    );
    yield r'recovery_rule_ref';
    yield serializers.serialize(
      object.recoveryRuleRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflineManifestDto object, {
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
    required LmsOfflineManifestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'authorization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorizationId = valueDes;
          break;
        case r'lease_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leaseId = valueDes;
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
        case r'resource_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resourceKind = valueDes;
          break;
        case r'resource_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resourceId = valueDes;
          break;
        case r'resource_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resourceVersion = valueDes;
          break;
        case r'device_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceId = valueDes;
          break;
        case r'data_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dataClass = valueDes;
          break;
        case r'byte_bound':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.byteBound = valueDes;
          break;
        case r'item_bound':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.itemBound = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'integrity_hash':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.integrityHash = valueDes;
          break;
        case r'custody_key_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodyKeyRef = valueDes;
          break;
        case r'revocation_rule_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.revocationRuleRef = valueDes;
          break;
        case r'recovery_rule_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recoveryRuleRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflineManifestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflineManifestDtoBuilder();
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
