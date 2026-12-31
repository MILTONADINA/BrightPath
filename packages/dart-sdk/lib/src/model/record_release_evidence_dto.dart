//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_release_evidence_dto.g.dart';

/// RecordReleaseEvidenceDto
///
/// Properties:
/// * [intentId]
/// * [releaseManifestDigest] - Digest of an admitted release manifest
/// * [artifactDigest] - Must equal the release's artifact digest
/// * [surface]
/// * [treeHash] - Git tree hash of the built source
/// * [kind]
/// * [result]
/// * [populationCount]
/// * [supersedesId] - The record this one corrects
@BuiltValue()
abstract class RecordReleaseEvidenceDto
    implements
        Built<RecordReleaseEvidenceDto, RecordReleaseEvidenceDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Digest of an admitted release manifest
  @BuiltValueField(wireName: r'release_manifest_digest')
  String get releaseManifestDigest;

  /// Must equal the release's artifact digest
  @BuiltValueField(wireName: r'artifact_digest')
  String get artifactDigest;

  @BuiltValueField(wireName: r'surface')
  RecordReleaseEvidenceDtoSurfaceEnum get surface;
  // enum surfaceEnum {  backend,  portal,  marketing,  android,  ios,  };

  /// Git tree hash of the built source
  @BuiltValueField(wireName: r'tree_hash')
  String get treeHash;

  @BuiltValueField(wireName: r'kind')
  RecordReleaseEvidenceDtoKindEnum get kind;
  // enum kindEnum {  SCAN,  PROVENANCE,  HEADERS,  SBOM,  DEPLOYMENT,  };

  @BuiltValueField(wireName: r'result')
  RecordReleaseEvidenceDtoResultEnum get result;
  // enum resultEnum {  PASS,  FAIL,  };

  @BuiltValueField(wireName: r'population_count')
  num get populationCount;

  /// The record this one corrects
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  RecordReleaseEvidenceDto._();

  factory RecordReleaseEvidenceDto(
          [void updates(RecordReleaseEvidenceDtoBuilder b)]) =
      _$RecordReleaseEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordReleaseEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordReleaseEvidenceDto> get serializer =>
      _$RecordReleaseEvidenceDtoSerializer();
}

class _$RecordReleaseEvidenceDtoSerializer
    implements PrimitiveSerializer<RecordReleaseEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    RecordReleaseEvidenceDto,
    _$RecordReleaseEvidenceDto
  ];

  @override
  final String wireName = r'RecordReleaseEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordReleaseEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'release_manifest_digest';
    yield serializers.serialize(
      object.releaseManifestDigest,
      specifiedType: const FullType(String),
    );
    yield r'artifact_digest';
    yield serializers.serialize(
      object.artifactDigest,
      specifiedType: const FullType(String),
    );
    yield r'surface';
    yield serializers.serialize(
      object.surface,
      specifiedType: const FullType(RecordReleaseEvidenceDtoSurfaceEnum),
    );
    yield r'tree_hash';
    yield serializers.serialize(
      object.treeHash,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(RecordReleaseEvidenceDtoKindEnum),
    );
    yield r'result';
    yield serializers.serialize(
      object.result,
      specifiedType: const FullType(RecordReleaseEvidenceDtoResultEnum),
    );
    yield r'population_count';
    yield serializers.serialize(
      object.populationCount,
      specifiedType: const FullType(num),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordReleaseEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RecordReleaseEvidenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'release_manifest_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.releaseManifestDigest = valueDes;
          break;
        case r'artifact_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.artifactDigest = valueDes;
          break;
        case r'surface':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RecordReleaseEvidenceDtoSurfaceEnum),
          ) as RecordReleaseEvidenceDtoSurfaceEnum;
          result.surface = valueDes;
          break;
        case r'tree_hash':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.treeHash = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RecordReleaseEvidenceDtoKindEnum),
          ) as RecordReleaseEvidenceDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'result':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RecordReleaseEvidenceDtoResultEnum),
          ) as RecordReleaseEvidenceDtoResultEnum;
          result.result = valueDes;
          break;
        case r'population_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.populationCount = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordReleaseEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordReleaseEvidenceDtoBuilder();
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

class RecordReleaseEvidenceDtoSurfaceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'backend')
  static const RecordReleaseEvidenceDtoSurfaceEnum backend =
      _$recordReleaseEvidenceDtoSurfaceEnum_backend;
  @BuiltValueEnumConst(wireName: r'portal')
  static const RecordReleaseEvidenceDtoSurfaceEnum portal =
      _$recordReleaseEvidenceDtoSurfaceEnum_portal;
  @BuiltValueEnumConst(wireName: r'marketing')
  static const RecordReleaseEvidenceDtoSurfaceEnum marketing =
      _$recordReleaseEvidenceDtoSurfaceEnum_marketing;
  @BuiltValueEnumConst(wireName: r'android')
  static const RecordReleaseEvidenceDtoSurfaceEnum android =
      _$recordReleaseEvidenceDtoSurfaceEnum_android;
  @BuiltValueEnumConst(wireName: r'ios')
  static const RecordReleaseEvidenceDtoSurfaceEnum ios =
      _$recordReleaseEvidenceDtoSurfaceEnum_ios;

  static Serializer<RecordReleaseEvidenceDtoSurfaceEnum> get serializer =>
      _$recordReleaseEvidenceDtoSurfaceEnumSerializer;

  const RecordReleaseEvidenceDtoSurfaceEnum._(String name) : super(name);

  static BuiltSet<RecordReleaseEvidenceDtoSurfaceEnum> get values =>
      _$recordReleaseEvidenceDtoSurfaceEnumValues;
  static RecordReleaseEvidenceDtoSurfaceEnum valueOf(String name) =>
      _$recordReleaseEvidenceDtoSurfaceEnumValueOf(name);
}

class RecordReleaseEvidenceDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCAN')
  static const RecordReleaseEvidenceDtoKindEnum SCAN =
      _$recordReleaseEvidenceDtoKindEnum_SCAN;
  @BuiltValueEnumConst(wireName: r'PROVENANCE')
  static const RecordReleaseEvidenceDtoKindEnum PROVENANCE =
      _$recordReleaseEvidenceDtoKindEnum_PROVENANCE;
  @BuiltValueEnumConst(wireName: r'HEADERS')
  static const RecordReleaseEvidenceDtoKindEnum HEADERS =
      _$recordReleaseEvidenceDtoKindEnum_HEADERS;
  @BuiltValueEnumConst(wireName: r'SBOM')
  static const RecordReleaseEvidenceDtoKindEnum SBOM =
      _$recordReleaseEvidenceDtoKindEnum_SBOM;
  @BuiltValueEnumConst(wireName: r'DEPLOYMENT')
  static const RecordReleaseEvidenceDtoKindEnum DEPLOYMENT =
      _$recordReleaseEvidenceDtoKindEnum_DEPLOYMENT;

  static Serializer<RecordReleaseEvidenceDtoKindEnum> get serializer =>
      _$recordReleaseEvidenceDtoKindEnumSerializer;

  const RecordReleaseEvidenceDtoKindEnum._(String name) : super(name);

  static BuiltSet<RecordReleaseEvidenceDtoKindEnum> get values =>
      _$recordReleaseEvidenceDtoKindEnumValues;
  static RecordReleaseEvidenceDtoKindEnum valueOf(String name) =>
      _$recordReleaseEvidenceDtoKindEnumValueOf(name);
}

class RecordReleaseEvidenceDtoResultEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PASS')
  static const RecordReleaseEvidenceDtoResultEnum PASS =
      _$recordReleaseEvidenceDtoResultEnum_PASS;
  @BuiltValueEnumConst(wireName: r'FAIL')
  static const RecordReleaseEvidenceDtoResultEnum FAIL =
      _$recordReleaseEvidenceDtoResultEnum_FAIL;

  static Serializer<RecordReleaseEvidenceDtoResultEnum> get serializer =>
      _$recordReleaseEvidenceDtoResultEnumSerializer;

  const RecordReleaseEvidenceDtoResultEnum._(String name) : super(name);

  static BuiltSet<RecordReleaseEvidenceDtoResultEnum> get values =>
      _$recordReleaseEvidenceDtoResultEnumValues;
  static RecordReleaseEvidenceDtoResultEnum valueOf(String name) =>
      _$recordReleaseEvidenceDtoResultEnumValueOf(name);
}
