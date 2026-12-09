//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_control_admit_manifest_dto.g.dart';

/// ReleaseControlAdmitManifestDto
///
/// Properties:
/// * [intentId] - Stable intent id (ZERO_OR_ONE).
/// * [targetTenantId] - Tenant the manifest must bind to (wrong-tenant check).
/// * [manifest] - Signed release/profile manifest.
@BuiltValue()
abstract class ReleaseControlAdmitManifestDto
    implements
        Built<
          ReleaseControlAdmitManifestDto,
          ReleaseControlAdmitManifestDtoBuilder
        > {
  /// Stable intent id (ZERO_OR_ONE).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Tenant the manifest must bind to (wrong-tenant check).
  @BuiltValueField(wireName: r'target_tenant_id')
  String get targetTenantId;

  /// Signed release/profile manifest.
  @BuiltValueField(wireName: r'manifest')
  BuiltMap<String, JsonObject?> get manifest;

  ReleaseControlAdmitManifestDto._();

  factory ReleaseControlAdmitManifestDto([
    void updates(ReleaseControlAdmitManifestDtoBuilder b),
  ]) = _$ReleaseControlAdmitManifestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseControlAdmitManifestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseControlAdmitManifestDto> get serializer =>
      _$ReleaseControlAdmitManifestDtoSerializer();
}

class _$ReleaseControlAdmitManifestDtoSerializer
    implements PrimitiveSerializer<ReleaseControlAdmitManifestDto> {
  @override
  final Iterable<Type> types = const [
    ReleaseControlAdmitManifestDto,
    _$ReleaseControlAdmitManifestDto,
  ];

  @override
  final String wireName = r'ReleaseControlAdmitManifestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseControlAdmitManifestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'target_tenant_id';
    yield serializers.serialize(
      object.targetTenantId,
      specifiedType: const FullType(String),
    );
    yield r'manifest';
    yield serializers.serialize(
      object.manifest,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseControlAdmitManifestDto object, {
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
    required ReleaseControlAdmitManifestDtoBuilder result,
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
        case r'target_tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.targetTenantId = valueDes;
          break;
        case r'manifest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.manifest.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReleaseControlAdmitManifestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseControlAdmitManifestDtoBuilder();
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
