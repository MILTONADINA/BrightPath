//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'audit_export_snapshot_view.g.dart';

/// AuditExportSnapshotView
///
/// Properties:
/// * [id]
/// * [status]
/// * [purpose]
/// * [scopeKind]
/// * [organizationId]
/// * [windowStart]
/// * [windowEnd]
/// * [upperSequence]
/// * [declaredTotal]
/// * [completeness]
/// * [policyVersion]
/// * [manifestDigest]
/// * [manifest] - The signed export manifest as stored
/// * [expiresAt]
/// * [createdAt]
@BuiltValue()
abstract class AuditExportSnapshotView
    implements Built<AuditExportSnapshotView, AuditExportSnapshotViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'status')
  AuditExportSnapshotViewStatusEnum get status;
  // enum statusEnum {  READY,  EXPIRED,  };

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'scope_kind')
  AuditExportSnapshotViewScopeKindEnum get scopeKind;
  // enum scopeKindEnum {  SCHOOL,  TENANT,  };

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'window_start')
  DateTime get windowStart;

  @BuiltValueField(wireName: r'window_end')
  DateTime get windowEnd;

  @BuiltValueField(wireName: r'upper_sequence')
  int get upperSequence;

  @BuiltValueField(wireName: r'declared_total')
  int get declaredTotal;

  @BuiltValueField(wireName: r'completeness')
  String get completeness;

  @BuiltValueField(wireName: r'policy_version')
  String get policyVersion;

  @BuiltValueField(wireName: r'manifest_digest')
  String get manifestDigest;

  /// The signed export manifest as stored
  @BuiltValueField(wireName: r'manifest')
  BuiltMap<String, JsonObject?> get manifest;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AuditExportSnapshotView._();

  factory AuditExportSnapshotView([
    void updates(AuditExportSnapshotViewBuilder b),
  ]) = _$AuditExportSnapshotView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuditExportSnapshotViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuditExportSnapshotView> get serializer =>
      _$AuditExportSnapshotViewSerializer();
}

class _$AuditExportSnapshotViewSerializer
    implements PrimitiveSerializer<AuditExportSnapshotView> {
  @override
  final Iterable<Type> types = const [
    AuditExportSnapshotView,
    _$AuditExportSnapshotView,
  ];

  @override
  final String wireName = r'AuditExportSnapshotView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuditExportSnapshotView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(AuditExportSnapshotViewStatusEnum),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'scope_kind';
    yield serializers.serialize(
      object.scopeKind,
      specifiedType: const FullType(AuditExportSnapshotViewScopeKindEnum),
    );
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'window_start';
    yield serializers.serialize(
      object.windowStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'window_end';
    yield serializers.serialize(
      object.windowEnd,
      specifiedType: const FullType(DateTime),
    );
    yield r'upper_sequence';
    yield serializers.serialize(
      object.upperSequence,
      specifiedType: const FullType(int),
    );
    yield r'declared_total';
    yield serializers.serialize(
      object.declaredTotal,
      specifiedType: const FullType(int),
    );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(String),
    );
    yield r'manifest_digest';
    yield serializers.serialize(
      object.manifestDigest,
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
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuditExportSnapshotView object, {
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
    required AuditExportSnapshotViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AuditExportSnapshotViewStatusEnum,
                    ),
                  )
                  as AuditExportSnapshotViewStatusEnum;
          result.status = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'scope_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AuditExportSnapshotViewScopeKindEnum,
                    ),
                  )
                  as AuditExportSnapshotViewScopeKindEnum;
          result.scopeKind = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'window_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.windowStart = valueDes;
          break;
        case r'window_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.windowEnd = valueDes;
          break;
        case r'upper_sequence':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.upperSequence = valueDes;
          break;
        case r'declared_total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.declaredTotal = valueDes;
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.completeness = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersion = valueDes;
          break;
        case r'manifest_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.manifestDigest = valueDes;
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
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuditExportSnapshotView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuditExportSnapshotViewBuilder();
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

class AuditExportSnapshotViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'READY')
  static const AuditExportSnapshotViewStatusEnum READY =
      _$auditExportSnapshotViewStatusEnum_READY;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const AuditExportSnapshotViewStatusEnum EXPIRED =
      _$auditExportSnapshotViewStatusEnum_EXPIRED;

  static Serializer<AuditExportSnapshotViewStatusEnum> get serializer =>
      _$auditExportSnapshotViewStatusEnumSerializer;

  const AuditExportSnapshotViewStatusEnum._(String name) : super(name);

  static BuiltSet<AuditExportSnapshotViewStatusEnum> get values =>
      _$auditExportSnapshotViewStatusEnumValues;
  static AuditExportSnapshotViewStatusEnum valueOf(String name) =>
      _$auditExportSnapshotViewStatusEnumValueOf(name);
}

class AuditExportSnapshotViewScopeKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHOOL')
  static const AuditExportSnapshotViewScopeKindEnum SCHOOL =
      _$auditExportSnapshotViewScopeKindEnum_SCHOOL;
  @BuiltValueEnumConst(wireName: r'TENANT')
  static const AuditExportSnapshotViewScopeKindEnum TENANT =
      _$auditExportSnapshotViewScopeKindEnum_TENANT;

  static Serializer<AuditExportSnapshotViewScopeKindEnum> get serializer =>
      _$auditExportSnapshotViewScopeKindEnumSerializer;

  const AuditExportSnapshotViewScopeKindEnum._(String name) : super(name);

  static BuiltSet<AuditExportSnapshotViewScopeKindEnum> get values =>
      _$auditExportSnapshotViewScopeKindEnumValues;
  static AuditExportSnapshotViewScopeKindEnum valueOf(String name) =>
      _$auditExportSnapshotViewScopeKindEnumValueOf(name);
}
