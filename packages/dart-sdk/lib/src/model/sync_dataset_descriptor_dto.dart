//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/sync_dataset_lease_summary_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/sync_dataset_capacity_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_dataset_descriptor_dto.g.dart';

/// SyncDatasetDescriptorDto
///
/// Properties:
/// * [datasetId]
/// * [schemaVersion]
/// * [sourceVersion]
/// * [observedAt]
/// * [completeness]
/// * [pageCount]
/// * [truncatedCollections]
/// * [expiresAt]
/// * [capacity]
/// * [revocationPolicy]
/// * [lease]
/// * [status]
/// * [reasons]
@BuiltValue()
abstract class SyncDatasetDescriptorDto
    implements
        Built<SyncDatasetDescriptorDto, SyncDatasetDescriptorDtoBuilder> {
  @BuiltValueField(wireName: r'dataset_id')
  String get datasetId;

  @BuiltValueField(wireName: r'schema_version')
  num get schemaVersion;

  @BuiltValueField(wireName: r'source_version')
  String? get sourceVersion;

  @BuiltValueField(wireName: r'observed_at')
  DateTime get observedAt;

  @BuiltValueField(wireName: r'completeness')
  SyncDatasetDescriptorDtoCompletenessEnum get completeness;
  // enum completenessEnum {  COMPLETE,  PARTIAL,  NONE,  };

  @BuiltValueField(wireName: r'page_count')
  num get pageCount;

  @BuiltValueField(wireName: r'truncated_collections')
  BuiltList<String> get truncatedCollections;

  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  @BuiltValueField(wireName: r'capacity')
  SyncDatasetCapacityDto get capacity;

  @BuiltValueField(wireName: r'revocation_policy')
  String? get revocationPolicy;

  @BuiltValueField(wireName: r'lease')
  SyncDatasetLeaseSummaryDto get lease;

  @BuiltValueField(wireName: r'status')
  SyncDatasetDescriptorDtoStatusEnum get status;
  // enum statusEnum {  AVAILABLE,  UNAVAILABLE,  STALE,  };

  @BuiltValueField(wireName: r'reasons')
  BuiltList<SyncDatasetDescriptorDtoReasonsEnum> get reasons;
  // enum reasonsEnum {  NO_AUTHORIZED_SCOPE,  CAPACITY_CAP_REACHED,  EXPIRY_POLICY_UNSET,  PARTIAL_PAGE,  LEASE_UNAVAILABLE,  SCOPE_REVOKED,  SCOPE_NARROWED,  CURSOR_GAP,  LEASE_EXPIRED,  LEASE_REVOKED,  };

  SyncDatasetDescriptorDto._();

  factory SyncDatasetDescriptorDto([
    void updates(SyncDatasetDescriptorDtoBuilder b),
  ]) = _$SyncDatasetDescriptorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncDatasetDescriptorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncDatasetDescriptorDto> get serializer =>
      _$SyncDatasetDescriptorDtoSerializer();
}

class _$SyncDatasetDescriptorDtoSerializer
    implements PrimitiveSerializer<SyncDatasetDescriptorDto> {
  @override
  final Iterable<Type> types = const [
    SyncDatasetDescriptorDto,
    _$SyncDatasetDescriptorDto,
  ];

  @override
  final String wireName = r'SyncDatasetDescriptorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncDatasetDescriptorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'dataset_id';
    yield serializers.serialize(
      object.datasetId,
      specifiedType: const FullType(String),
    );
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(num),
    );
    yield r'source_version';
    yield object.sourceVersion == null
        ? null
        : serializers.serialize(
            object.sourceVersion,
            specifiedType: const FullType.nullable(String),
          );
    yield r'observed_at';
    yield serializers.serialize(
      object.observedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(SyncDatasetDescriptorDtoCompletenessEnum),
    );
    yield r'page_count';
    yield serializers.serialize(
      object.pageCount,
      specifiedType: const FullType(num),
    );
    yield r'truncated_collections';
    yield serializers.serialize(
      object.truncatedCollections,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'expires_at';
    yield object.expiresAt == null
        ? null
        : serializers.serialize(
            object.expiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(SyncDatasetCapacityDto),
    );
    yield r'revocation_policy';
    yield object.revocationPolicy == null
        ? null
        : serializers.serialize(
            object.revocationPolicy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'lease';
    yield serializers.serialize(
      object.lease,
      specifiedType: const FullType(SyncDatasetLeaseSummaryDto),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(SyncDatasetDescriptorDtoStatusEnum),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [
        FullType(SyncDatasetDescriptorDtoReasonsEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncDatasetDescriptorDto object, {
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
    required SyncDatasetDescriptorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'dataset_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.datasetId = valueDes;
          break;
        case r'schema_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.schemaVersion = valueDes;
          break;
        case r'source_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.sourceVersion = valueDes;
          break;
        case r'observed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.observedAt = valueDes;
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncDatasetDescriptorDtoCompletenessEnum,
                    ),
                  )
                  as SyncDatasetDescriptorDtoCompletenessEnum;
          result.completeness = valueDes;
          break;
        case r'page_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.pageCount = valueDes;
          break;
        case r'truncated_collections':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.truncatedCollections.replace(valueDes);
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SyncDatasetCapacityDto),
                  )
                  as SyncDatasetCapacityDto;
          result.capacity.replace(valueDes);
          break;
        case r'revocation_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.revocationPolicy = valueDes;
          break;
        case r'lease':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SyncDatasetLeaseSummaryDto),
                  )
                  as SyncDatasetLeaseSummaryDto;
          result.lease.replace(valueDes);
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncDatasetDescriptorDtoStatusEnum,
                    ),
                  )
                  as SyncDatasetDescriptorDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SyncDatasetDescriptorDtoReasonsEnum),
                    ]),
                  )
                  as BuiltList<SyncDatasetDescriptorDtoReasonsEnum>;
          result.reasons.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncDatasetDescriptorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncDatasetDescriptorDtoBuilder();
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

class SyncDatasetDescriptorDtoCompletenessEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COMPLETE')
  static const SyncDatasetDescriptorDtoCompletenessEnum COMPLETE =
      _$syncDatasetDescriptorDtoCompletenessEnum_COMPLETE;
  @BuiltValueEnumConst(wireName: r'PARTIAL')
  static const SyncDatasetDescriptorDtoCompletenessEnum PARTIAL =
      _$syncDatasetDescriptorDtoCompletenessEnum_PARTIAL;
  @BuiltValueEnumConst(wireName: r'NONE')
  static const SyncDatasetDescriptorDtoCompletenessEnum NONE =
      _$syncDatasetDescriptorDtoCompletenessEnum_NONE;

  static Serializer<SyncDatasetDescriptorDtoCompletenessEnum> get serializer =>
      _$syncDatasetDescriptorDtoCompletenessEnumSerializer;

  const SyncDatasetDescriptorDtoCompletenessEnum._(String name) : super(name);

  static BuiltSet<SyncDatasetDescriptorDtoCompletenessEnum> get values =>
      _$syncDatasetDescriptorDtoCompletenessEnumValues;
  static SyncDatasetDescriptorDtoCompletenessEnum valueOf(String name) =>
      _$syncDatasetDescriptorDtoCompletenessEnumValueOf(name);
}

class SyncDatasetDescriptorDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'AVAILABLE')
  static const SyncDatasetDescriptorDtoStatusEnum AVAILABLE =
      _$syncDatasetDescriptorDtoStatusEnum_AVAILABLE;
  @BuiltValueEnumConst(wireName: r'UNAVAILABLE')
  static const SyncDatasetDescriptorDtoStatusEnum UNAVAILABLE =
      _$syncDatasetDescriptorDtoStatusEnum_UNAVAILABLE;
  @BuiltValueEnumConst(wireName: r'STALE')
  static const SyncDatasetDescriptorDtoStatusEnum STALE =
      _$syncDatasetDescriptorDtoStatusEnum_STALE;

  static Serializer<SyncDatasetDescriptorDtoStatusEnum> get serializer =>
      _$syncDatasetDescriptorDtoStatusEnumSerializer;

  const SyncDatasetDescriptorDtoStatusEnum._(String name) : super(name);

  static BuiltSet<SyncDatasetDescriptorDtoStatusEnum> get values =>
      _$syncDatasetDescriptorDtoStatusEnumValues;
  static SyncDatasetDescriptorDtoStatusEnum valueOf(String name) =>
      _$syncDatasetDescriptorDtoStatusEnumValueOf(name);
}

class SyncDatasetDescriptorDtoReasonsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NO_AUTHORIZED_SCOPE')
  static const SyncDatasetDescriptorDtoReasonsEnum NO_AUTHORIZED_SCOPE =
      _$syncDatasetDescriptorDtoReasonsEnum_NO_AUTHORIZED_SCOPE;
  @BuiltValueEnumConst(wireName: r'CAPACITY_CAP_REACHED')
  static const SyncDatasetDescriptorDtoReasonsEnum CAPACITY_CAP_REACHED =
      _$syncDatasetDescriptorDtoReasonsEnum_CAPACITY_CAP_REACHED;
  @BuiltValueEnumConst(wireName: r'EXPIRY_POLICY_UNSET')
  static const SyncDatasetDescriptorDtoReasonsEnum EXPIRY_POLICY_UNSET =
      _$syncDatasetDescriptorDtoReasonsEnum_EXPIRY_POLICY_UNSET;
  @BuiltValueEnumConst(wireName: r'PARTIAL_PAGE')
  static const SyncDatasetDescriptorDtoReasonsEnum PARTIAL_PAGE =
      _$syncDatasetDescriptorDtoReasonsEnum_PARTIAL_PAGE;
  @BuiltValueEnumConst(wireName: r'LEASE_UNAVAILABLE')
  static const SyncDatasetDescriptorDtoReasonsEnum LEASE_UNAVAILABLE =
      _$syncDatasetDescriptorDtoReasonsEnum_LEASE_UNAVAILABLE;
  @BuiltValueEnumConst(wireName: r'SCOPE_REVOKED')
  static const SyncDatasetDescriptorDtoReasonsEnum SCOPE_REVOKED =
      _$syncDatasetDescriptorDtoReasonsEnum_SCOPE_REVOKED;
  @BuiltValueEnumConst(wireName: r'SCOPE_NARROWED')
  static const SyncDatasetDescriptorDtoReasonsEnum SCOPE_NARROWED =
      _$syncDatasetDescriptorDtoReasonsEnum_SCOPE_NARROWED;
  @BuiltValueEnumConst(wireName: r'CURSOR_GAP')
  static const SyncDatasetDescriptorDtoReasonsEnum CURSOR_GAP =
      _$syncDatasetDescriptorDtoReasonsEnum_CURSOR_GAP;
  @BuiltValueEnumConst(wireName: r'LEASE_EXPIRED')
  static const SyncDatasetDescriptorDtoReasonsEnum LEASE_EXPIRED =
      _$syncDatasetDescriptorDtoReasonsEnum_LEASE_EXPIRED;
  @BuiltValueEnumConst(wireName: r'LEASE_REVOKED')
  static const SyncDatasetDescriptorDtoReasonsEnum LEASE_REVOKED =
      _$syncDatasetDescriptorDtoReasonsEnum_LEASE_REVOKED;

  static Serializer<SyncDatasetDescriptorDtoReasonsEnum> get serializer =>
      _$syncDatasetDescriptorDtoReasonsEnumSerializer;

  const SyncDatasetDescriptorDtoReasonsEnum._(String name) : super(name);

  static BuiltSet<SyncDatasetDescriptorDtoReasonsEnum> get values =>
      _$syncDatasetDescriptorDtoReasonsEnumValues;
  static SyncDatasetDescriptorDtoReasonsEnum valueOf(String name) =>
      _$syncDatasetDescriptorDtoReasonsEnumValueOf(name);
}
