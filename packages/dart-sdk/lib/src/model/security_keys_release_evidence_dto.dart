//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/security_keys_evidence_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_keys_release_evidence_dto.g.dart';

/// SecurityKeysReleaseEvidenceDto
///
/// Properties:
/// * [surface]
/// * [verifiedArtifactDigest] - Set only after a passing post-activation deployment verification
/// * [treeHash]
/// * [catalogueDigest]
/// * [evidence]
/// * [complete] - False when any required kind is missing or failing
@BuiltValue()
abstract class SecurityKeysReleaseEvidenceDto
    implements
        Built<
          SecurityKeysReleaseEvidenceDto,
          SecurityKeysReleaseEvidenceDtoBuilder
        > {
  @BuiltValueField(wireName: r'surface')
  SecurityKeysReleaseEvidenceDtoSurfaceEnum get surface;
  // enum surfaceEnum {  backend,  portal,  marketing,  android,  ios,  };

  /// Set only after a passing post-activation deployment verification
  @BuiltValueField(wireName: r'verified_artifact_digest')
  String? get verifiedArtifactDigest;

  @BuiltValueField(wireName: r'tree_hash')
  String get treeHash;

  @BuiltValueField(wireName: r'catalogue_digest')
  String get catalogueDigest;

  @BuiltValueField(wireName: r'evidence')
  BuiltList<SecurityKeysEvidenceItemDto> get evidence;

  /// False when any required kind is missing or failing
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  SecurityKeysReleaseEvidenceDto._();

  factory SecurityKeysReleaseEvidenceDto([
    void updates(SecurityKeysReleaseEvidenceDtoBuilder b),
  ]) = _$SecurityKeysReleaseEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityKeysReleaseEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityKeysReleaseEvidenceDto> get serializer =>
      _$SecurityKeysReleaseEvidenceDtoSerializer();
}

class _$SecurityKeysReleaseEvidenceDtoSerializer
    implements PrimitiveSerializer<SecurityKeysReleaseEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    SecurityKeysReleaseEvidenceDto,
    _$SecurityKeysReleaseEvidenceDto,
  ];

  @override
  final String wireName = r'SecurityKeysReleaseEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityKeysReleaseEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'surface';
    yield serializers.serialize(
      object.surface,
      specifiedType: const FullType(SecurityKeysReleaseEvidenceDtoSurfaceEnum),
    );
    yield r'verified_artifact_digest';
    yield object.verifiedArtifactDigest == null
        ? null
        : serializers.serialize(
            object.verifiedArtifactDigest,
            specifiedType: const FullType.nullable(String),
          );
    yield r'tree_hash';
    yield serializers.serialize(
      object.treeHash,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_digest';
    yield serializers.serialize(
      object.catalogueDigest,
      specifiedType: const FullType(String),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(BuiltList, [
        FullType(SecurityKeysEvidenceItemDto),
      ]),
    );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityKeysReleaseEvidenceDto object, {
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
    required SecurityKeysReleaseEvidenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'surface':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityKeysReleaseEvidenceDtoSurfaceEnum,
                    ),
                  )
                  as SecurityKeysReleaseEvidenceDtoSurfaceEnum;
          result.surface = valueDes;
          break;
        case r'verified_artifact_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.verifiedArtifactDigest = valueDes;
          break;
        case r'tree_hash':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.treeHash = valueDes;
          break;
        case r'catalogue_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueDigest = valueDes;
          break;
        case r'evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SecurityKeysEvidenceItemDto),
                    ]),
                  )
                  as BuiltList<SecurityKeysEvidenceItemDto>;
          result.evidence.replace(valueDes);
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityKeysReleaseEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityKeysReleaseEvidenceDtoBuilder();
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

class SecurityKeysReleaseEvidenceDtoSurfaceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'backend')
  static const SecurityKeysReleaseEvidenceDtoSurfaceEnum backend =
      _$securityKeysReleaseEvidenceDtoSurfaceEnum_backend;
  @BuiltValueEnumConst(wireName: r'portal')
  static const SecurityKeysReleaseEvidenceDtoSurfaceEnum portal =
      _$securityKeysReleaseEvidenceDtoSurfaceEnum_portal;
  @BuiltValueEnumConst(wireName: r'marketing')
  static const SecurityKeysReleaseEvidenceDtoSurfaceEnum marketing =
      _$securityKeysReleaseEvidenceDtoSurfaceEnum_marketing;
  @BuiltValueEnumConst(wireName: r'android')
  static const SecurityKeysReleaseEvidenceDtoSurfaceEnum android =
      _$securityKeysReleaseEvidenceDtoSurfaceEnum_android;
  @BuiltValueEnumConst(wireName: r'ios')
  static const SecurityKeysReleaseEvidenceDtoSurfaceEnum ios =
      _$securityKeysReleaseEvidenceDtoSurfaceEnum_ios;

  static Serializer<SecurityKeysReleaseEvidenceDtoSurfaceEnum> get serializer =>
      _$securityKeysReleaseEvidenceDtoSurfaceEnumSerializer;

  const SecurityKeysReleaseEvidenceDtoSurfaceEnum._(String name) : super(name);

  static BuiltSet<SecurityKeysReleaseEvidenceDtoSurfaceEnum> get values =>
      _$securityKeysReleaseEvidenceDtoSurfaceEnumValues;
  static SecurityKeysReleaseEvidenceDtoSurfaceEnum valueOf(String name) =>
      _$securityKeysReleaseEvidenceDtoSurfaceEnumValueOf(name);
}
