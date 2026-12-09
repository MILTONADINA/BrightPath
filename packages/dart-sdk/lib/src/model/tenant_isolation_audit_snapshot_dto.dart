//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenant_isolation_audit_snapshot_dto.g.dart';

/// TenantIsolationAuditSnapshotDto
///
/// Properties:
/// * [id]
/// * [scopeKind]
/// * [asOf] - Cohort upper bound (inclusive), ISO 8601
/// * [expiresAt] - Snapshot expiry, ISO 8601
/// * [cohortCount] - Exact authorized cohort size at as_of
@BuiltValue()
abstract class TenantIsolationAuditSnapshotDto
    implements
        Built<
          TenantIsolationAuditSnapshotDto,
          TenantIsolationAuditSnapshotDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'scope_kind')
  TenantIsolationAuditSnapshotDtoScopeKindEnum get scopeKind;
  // enum scopeKindEnum {  SCHOOL,  PLATFORM_CONTROL_PLANE,  };

  /// Cohort upper bound (inclusive), ISO 8601
  @BuiltValueField(wireName: r'as_of')
  String get asOf;

  /// Snapshot expiry, ISO 8601
  @BuiltValueField(wireName: r'expires_at')
  String get expiresAt;

  /// Exact authorized cohort size at as_of
  @BuiltValueField(wireName: r'cohort_count')
  num get cohortCount;

  TenantIsolationAuditSnapshotDto._();

  factory TenantIsolationAuditSnapshotDto([
    void updates(TenantIsolationAuditSnapshotDtoBuilder b),
  ]) = _$TenantIsolationAuditSnapshotDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenantIsolationAuditSnapshotDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenantIsolationAuditSnapshotDto> get serializer =>
      _$TenantIsolationAuditSnapshotDtoSerializer();
}

class _$TenantIsolationAuditSnapshotDtoSerializer
    implements PrimitiveSerializer<TenantIsolationAuditSnapshotDto> {
  @override
  final Iterable<Type> types = const [
    TenantIsolationAuditSnapshotDto,
    _$TenantIsolationAuditSnapshotDto,
  ];

  @override
  final String wireName = r'TenantIsolationAuditSnapshotDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenantIsolationAuditSnapshotDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'scope_kind';
    yield serializers.serialize(
      object.scopeKind,
      specifiedType: const FullType(
        TenantIsolationAuditSnapshotDtoScopeKindEnum,
      ),
    );
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(String),
    );
    yield r'cohort_count';
    yield serializers.serialize(
      object.cohortCount,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenantIsolationAuditSnapshotDto object, {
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
    required TenantIsolationAuditSnapshotDtoBuilder result,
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
        case r'scope_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenantIsolationAuditSnapshotDtoScopeKindEnum,
                    ),
                  )
                  as TenantIsolationAuditSnapshotDtoScopeKindEnum;
          result.scopeKind = valueDes;
          break;
        case r'as_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.asOf = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiresAt = valueDes;
          break;
        case r'cohort_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.cohortCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenantIsolationAuditSnapshotDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenantIsolationAuditSnapshotDtoBuilder();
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

class TenantIsolationAuditSnapshotDtoScopeKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHOOL')
  static const TenantIsolationAuditSnapshotDtoScopeKindEnum SCHOOL =
      _$tenantIsolationAuditSnapshotDtoScopeKindEnum_SCHOOL;
  @BuiltValueEnumConst(wireName: r'PLATFORM_CONTROL_PLANE')
  static const TenantIsolationAuditSnapshotDtoScopeKindEnum
  PLATFORM_CONTROL_PLANE =
      _$tenantIsolationAuditSnapshotDtoScopeKindEnum_PLATFORM_CONTROL_PLANE;

  static Serializer<TenantIsolationAuditSnapshotDtoScopeKindEnum>
  get serializer => _$tenantIsolationAuditSnapshotDtoScopeKindEnumSerializer;

  const TenantIsolationAuditSnapshotDtoScopeKindEnum._(String name)
    : super(name);

  static BuiltSet<TenantIsolationAuditSnapshotDtoScopeKindEnum> get values =>
      _$tenantIsolationAuditSnapshotDtoScopeKindEnumValues;
  static TenantIsolationAuditSnapshotDtoScopeKindEnum valueOf(String name) =>
      _$tenantIsolationAuditSnapshotDtoScopeKindEnumValueOf(name);
}
