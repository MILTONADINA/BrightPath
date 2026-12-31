//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_evidence_record_dto.g.dart';

/// ReleaseEvidenceRecordDto
///
/// Properties:
/// * [id]
/// * [releaseManifestDigest]
/// * [artifactDigest]
/// * [catalogueDigest]
/// * [surface]
/// * [treeHash]
/// * [kind]
/// * [result]
/// * [populationCount]
/// * [recordedBy]
/// * [recordedByKind]
/// * [capturedAt]
/// * [supersedesId]
@BuiltValue()
abstract class ReleaseEvidenceRecordDto
    implements
        Built<ReleaseEvidenceRecordDto, ReleaseEvidenceRecordDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'release_manifest_digest')
  String? get releaseManifestDigest;

  @BuiltValueField(wireName: r'artifact_digest')
  String get artifactDigest;

  @BuiltValueField(wireName: r'catalogue_digest')
  String get catalogueDigest;

  @BuiltValueField(wireName: r'surface')
  ReleaseEvidenceRecordDtoSurfaceEnum get surface;
  // enum surfaceEnum {  backend,  portal,  marketing,  android,  ios,  };

  @BuiltValueField(wireName: r'tree_hash')
  String get treeHash;

  @BuiltValueField(wireName: r'kind')
  ReleaseEvidenceRecordDtoKindEnum get kind;
  // enum kindEnum {  SCAN,  PROVENANCE,  HEADERS,  SBOM,  DEPLOYMENT,  };

  @BuiltValueField(wireName: r'result')
  ReleaseEvidenceRecordDtoResultEnum get result;
  // enum resultEnum {  PASS,  FAIL,  };

  @BuiltValueField(wireName: r'population_count')
  num get populationCount;

  @BuiltValueField(wireName: r'recorded_by')
  String? get recordedBy;

  @BuiltValueField(wireName: r'recorded_by_kind')
  String? get recordedByKind;

  @BuiltValueField(wireName: r'captured_at')
  String get capturedAt;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  ReleaseEvidenceRecordDto._();

  factory ReleaseEvidenceRecordDto(
          [void updates(ReleaseEvidenceRecordDtoBuilder b)]) =
      _$ReleaseEvidenceRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseEvidenceRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseEvidenceRecordDto> get serializer =>
      _$ReleaseEvidenceRecordDtoSerializer();
}

class _$ReleaseEvidenceRecordDtoSerializer
    implements PrimitiveSerializer<ReleaseEvidenceRecordDto> {
  @override
  final Iterable<Type> types = const [
    ReleaseEvidenceRecordDto,
    _$ReleaseEvidenceRecordDto
  ];

  @override
  final String wireName = r'ReleaseEvidenceRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseEvidenceRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'release_manifest_digest';
    yield object.releaseManifestDigest == null
        ? null
        : serializers.serialize(
            object.releaseManifestDigest,
            specifiedType: const FullType.nullable(String),
          );
    yield r'artifact_digest';
    yield serializers.serialize(
      object.artifactDigest,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_digest';
    yield serializers.serialize(
      object.catalogueDigest,
      specifiedType: const FullType(String),
    );
    yield r'surface';
    yield serializers.serialize(
      object.surface,
      specifiedType: const FullType(ReleaseEvidenceRecordDtoSurfaceEnum),
    );
    yield r'tree_hash';
    yield serializers.serialize(
      object.treeHash,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(ReleaseEvidenceRecordDtoKindEnum),
    );
    yield r'result';
    yield serializers.serialize(
      object.result,
      specifiedType: const FullType(ReleaseEvidenceRecordDtoResultEnum),
    );
    yield r'population_count';
    yield serializers.serialize(
      object.populationCount,
      specifiedType: const FullType(num),
    );
    yield r'recorded_by';
    yield object.recordedBy == null
        ? null
        : serializers.serialize(
            object.recordedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'recorded_by_kind';
    yield object.recordedByKind == null
        ? null
        : serializers.serialize(
            object.recordedByKind,
            specifiedType: const FullType.nullable(String),
          );
    yield r'captured_at';
    yield serializers.serialize(
      object.capturedAt,
      specifiedType: const FullType(String),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseEvidenceRecordDto object, {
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
    required ReleaseEvidenceRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'release_manifest_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.releaseManifestDigest = valueDes;
          break;
        case r'artifact_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.artifactDigest = valueDes;
          break;
        case r'catalogue_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.catalogueDigest = valueDes;
          break;
        case r'surface':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ReleaseEvidenceRecordDtoSurfaceEnum),
          ) as ReleaseEvidenceRecordDtoSurfaceEnum;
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
            specifiedType: const FullType(ReleaseEvidenceRecordDtoKindEnum),
          ) as ReleaseEvidenceRecordDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'result':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ReleaseEvidenceRecordDtoResultEnum),
          ) as ReleaseEvidenceRecordDtoResultEnum;
          result.result = valueDes;
          break;
        case r'population_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.populationCount = valueDes;
          break;
        case r'recorded_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.recordedBy = valueDes;
          break;
        case r'recorded_by_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.recordedByKind = valueDes;
          break;
        case r'captured_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.capturedAt = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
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
  ReleaseEvidenceRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseEvidenceRecordDtoBuilder();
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

class ReleaseEvidenceRecordDtoSurfaceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'backend')
  static const ReleaseEvidenceRecordDtoSurfaceEnum backend =
      _$releaseEvidenceRecordDtoSurfaceEnum_backend;
  @BuiltValueEnumConst(wireName: r'portal')
  static const ReleaseEvidenceRecordDtoSurfaceEnum portal =
      _$releaseEvidenceRecordDtoSurfaceEnum_portal;
  @BuiltValueEnumConst(wireName: r'marketing')
  static const ReleaseEvidenceRecordDtoSurfaceEnum marketing =
      _$releaseEvidenceRecordDtoSurfaceEnum_marketing;
  @BuiltValueEnumConst(wireName: r'android')
  static const ReleaseEvidenceRecordDtoSurfaceEnum android =
      _$releaseEvidenceRecordDtoSurfaceEnum_android;
  @BuiltValueEnumConst(wireName: r'ios')
  static const ReleaseEvidenceRecordDtoSurfaceEnum ios =
      _$releaseEvidenceRecordDtoSurfaceEnum_ios;

  static Serializer<ReleaseEvidenceRecordDtoSurfaceEnum> get serializer =>
      _$releaseEvidenceRecordDtoSurfaceEnumSerializer;

  const ReleaseEvidenceRecordDtoSurfaceEnum._(String name) : super(name);

  static BuiltSet<ReleaseEvidenceRecordDtoSurfaceEnum> get values =>
      _$releaseEvidenceRecordDtoSurfaceEnumValues;
  static ReleaseEvidenceRecordDtoSurfaceEnum valueOf(String name) =>
      _$releaseEvidenceRecordDtoSurfaceEnumValueOf(name);
}

class ReleaseEvidenceRecordDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCAN')
  static const ReleaseEvidenceRecordDtoKindEnum SCAN =
      _$releaseEvidenceRecordDtoKindEnum_SCAN;
  @BuiltValueEnumConst(wireName: r'PROVENANCE')
  static const ReleaseEvidenceRecordDtoKindEnum PROVENANCE =
      _$releaseEvidenceRecordDtoKindEnum_PROVENANCE;
  @BuiltValueEnumConst(wireName: r'HEADERS')
  static const ReleaseEvidenceRecordDtoKindEnum HEADERS =
      _$releaseEvidenceRecordDtoKindEnum_HEADERS;
  @BuiltValueEnumConst(wireName: r'SBOM')
  static const ReleaseEvidenceRecordDtoKindEnum SBOM =
      _$releaseEvidenceRecordDtoKindEnum_SBOM;
  @BuiltValueEnumConst(wireName: r'DEPLOYMENT')
  static const ReleaseEvidenceRecordDtoKindEnum DEPLOYMENT =
      _$releaseEvidenceRecordDtoKindEnum_DEPLOYMENT;

  static Serializer<ReleaseEvidenceRecordDtoKindEnum> get serializer =>
      _$releaseEvidenceRecordDtoKindEnumSerializer;

  const ReleaseEvidenceRecordDtoKindEnum._(String name) : super(name);

  static BuiltSet<ReleaseEvidenceRecordDtoKindEnum> get values =>
      _$releaseEvidenceRecordDtoKindEnumValues;
  static ReleaseEvidenceRecordDtoKindEnum valueOf(String name) =>
      _$releaseEvidenceRecordDtoKindEnumValueOf(name);
}

class ReleaseEvidenceRecordDtoResultEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PASS')
  static const ReleaseEvidenceRecordDtoResultEnum PASS =
      _$releaseEvidenceRecordDtoResultEnum_PASS;
  @BuiltValueEnumConst(wireName: r'FAIL')
  static const ReleaseEvidenceRecordDtoResultEnum FAIL =
      _$releaseEvidenceRecordDtoResultEnum_FAIL;

  static Serializer<ReleaseEvidenceRecordDtoResultEnum> get serializer =>
      _$releaseEvidenceRecordDtoResultEnumSerializer;

  const ReleaseEvidenceRecordDtoResultEnum._(String name) : super(name);

  static BuiltSet<ReleaseEvidenceRecordDtoResultEnum> get values =>
      _$releaseEvidenceRecordDtoResultEnumValues;
  static ReleaseEvidenceRecordDtoResultEnum valueOf(String name) =>
      _$releaseEvidenceRecordDtoResultEnumValueOf(name);
}
