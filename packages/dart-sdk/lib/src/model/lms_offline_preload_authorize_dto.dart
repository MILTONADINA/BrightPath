//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_preload_authorize_dto.g.dart';

/// LmsOfflinePreloadAuthorizeDto
///
/// Properties:
/// * [intentId] - Logical-effect key
/// * [organizationId] - ADR-006 leaf school
/// * [resourceKind]
/// * [resourceId]
/// * [resourceVersion] - Version the client read online
/// * [deviceId] - Registered device id (opaque)
/// * [byteBound]
/// * [itemBound]
/// * [expiresAt]
/// * [custodyKeyRef] - Custody key reference (never key material)
/// * [dataClass] - Profile-listed data class
/// * [integrityHash] - SHA-256 of the projection, hex
/// * [revocationRuleRef]
/// * [recoveryRuleRef] - Device-loss recovery rule reference
@BuiltValue()
abstract class LmsOfflinePreloadAuthorizeDto
    implements
        Built<
          LmsOfflinePreloadAuthorizeDto,
          LmsOfflinePreloadAuthorizeDtoBuilder
        > {
  /// Logical-effect key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// ADR-006 leaf school
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'resource_kind')
  LmsOfflinePreloadAuthorizeDtoResourceKindEnum get resourceKind;
  // enum resourceKindEnum {  course_material,  };

  @BuiltValueField(wireName: r'resource_id')
  String get resourceId;

  /// Version the client read online
  @BuiltValueField(wireName: r'resource_version')
  String get resourceVersion;

  /// Registered device id (opaque)
  @BuiltValueField(wireName: r'device_id')
  String get deviceId;

  @BuiltValueField(wireName: r'byte_bound')
  num? get byteBound;

  @BuiltValueField(wireName: r'item_bound')
  num? get itemBound;

  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  /// Custody key reference (never key material)
  @BuiltValueField(wireName: r'custody_key_ref')
  String? get custodyKeyRef;

  /// Profile-listed data class
  @BuiltValueField(wireName: r'data_class')
  String? get dataClass;

  /// SHA-256 of the projection, hex
  @BuiltValueField(wireName: r'integrity_hash')
  String? get integrityHash;

  @BuiltValueField(wireName: r'revocation_rule_ref')
  String? get revocationRuleRef;

  /// Device-loss recovery rule reference
  @BuiltValueField(wireName: r'recovery_rule_ref')
  String? get recoveryRuleRef;

  LmsOfflinePreloadAuthorizeDto._();

  factory LmsOfflinePreloadAuthorizeDto([
    void updates(LmsOfflinePreloadAuthorizeDtoBuilder b),
  ]) = _$LmsOfflinePreloadAuthorizeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflinePreloadAuthorizeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflinePreloadAuthorizeDto> get serializer =>
      _$LmsOfflinePreloadAuthorizeDtoSerializer();
}

class _$LmsOfflinePreloadAuthorizeDtoSerializer
    implements PrimitiveSerializer<LmsOfflinePreloadAuthorizeDto> {
  @override
  final Iterable<Type> types = const [
    LmsOfflinePreloadAuthorizeDto,
    _$LmsOfflinePreloadAuthorizeDto,
  ];

  @override
  final String wireName = r'LmsOfflinePreloadAuthorizeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflinePreloadAuthorizeDto object, {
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
    yield r'resource_kind';
    yield serializers.serialize(
      object.resourceKind,
      specifiedType: const FullType(
        LmsOfflinePreloadAuthorizeDtoResourceKindEnum,
      ),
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
    if (object.byteBound != null) {
      yield r'byte_bound';
      yield serializers.serialize(
        object.byteBound,
        specifiedType: const FullType(num),
      );
    }
    if (object.itemBound != null) {
      yield r'item_bound';
      yield serializers.serialize(
        object.itemBound,
        specifiedType: const FullType(num),
      );
    }
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.custodyKeyRef != null) {
      yield r'custody_key_ref';
      yield serializers.serialize(
        object.custodyKeyRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.dataClass != null) {
      yield r'data_class';
      yield serializers.serialize(
        object.dataClass,
        specifiedType: const FullType(String),
      );
    }
    if (object.integrityHash != null) {
      yield r'integrity_hash';
      yield serializers.serialize(
        object.integrityHash,
        specifiedType: const FullType(String),
      );
    }
    if (object.revocationRuleRef != null) {
      yield r'revocation_rule_ref';
      yield serializers.serialize(
        object.revocationRuleRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.recoveryRuleRef != null) {
      yield r'recovery_rule_ref';
      yield serializers.serialize(
        object.recoveryRuleRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflinePreloadAuthorizeDto object, {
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
    required LmsOfflinePreloadAuthorizeDtoBuilder result,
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
        case r'resource_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsOfflinePreloadAuthorizeDtoResourceKindEnum,
                    ),
                  )
                  as LmsOfflinePreloadAuthorizeDtoResourceKindEnum;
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
        case r'custody_key_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodyKeyRef = valueDes;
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
        case r'integrity_hash':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.integrityHash = valueDes;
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
  LmsOfflinePreloadAuthorizeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflinePreloadAuthorizeDtoBuilder();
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

class LmsOfflinePreloadAuthorizeDtoResourceKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'course_material')
  static const LmsOfflinePreloadAuthorizeDtoResourceKindEnum courseMaterial =
      _$lmsOfflinePreloadAuthorizeDtoResourceKindEnum_courseMaterial;

  static Serializer<LmsOfflinePreloadAuthorizeDtoResourceKindEnum>
  get serializer => _$lmsOfflinePreloadAuthorizeDtoResourceKindEnumSerializer;

  const LmsOfflinePreloadAuthorizeDtoResourceKindEnum._(String name)
    : super(name);

  static BuiltSet<LmsOfflinePreloadAuthorizeDtoResourceKindEnum> get values =>
      _$lmsOfflinePreloadAuthorizeDtoResourceKindEnumValues;
  static LmsOfflinePreloadAuthorizeDtoResourceKindEnum valueOf(String name) =>
      _$lmsOfflinePreloadAuthorizeDtoResourceKindEnumValueOf(name);
}
