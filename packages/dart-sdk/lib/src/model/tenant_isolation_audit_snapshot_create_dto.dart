//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenant_isolation_audit_snapshot_create_dto.g.dart';

/// TenantIsolationAuditSnapshotCreateDto
///
/// Properties:
/// * [createdFrom] - Earliest created_at (inclusive), ISO 8601
/// * [createdTo] - Latest created_at (exclusive), ISO 8601
/// * [actorId] - Acting user id (actor)
/// * [action] - Exact action, e.g. UPDATE
/// * [entityType] - Exact resource_type (entity)
/// * [entityId] - Resource id (entity)
/// * [schoolId] - School to search. Required for school administrators when they hold more than one school; must be a school they hold a role in. Ignored for the platform operator.
/// * [tenantId] - Tenant to search. Platform operator only; ignored for school administrators.
/// * [intentId] - Client intent id. A retry with the same id and filters returns the same snapshot; the same id with different filters is refused.
@BuiltValue()
abstract class TenantIsolationAuditSnapshotCreateDto
    implements
        Built<
          TenantIsolationAuditSnapshotCreateDto,
          TenantIsolationAuditSnapshotCreateDtoBuilder
        > {
  /// Earliest created_at (inclusive), ISO 8601
  @BuiltValueField(wireName: r'created_from')
  String? get createdFrom;

  /// Latest created_at (exclusive), ISO 8601
  @BuiltValueField(wireName: r'created_to')
  String? get createdTo;

  /// Acting user id (actor)
  @BuiltValueField(wireName: r'actor_id')
  String? get actorId;

  /// Exact action, e.g. UPDATE
  @BuiltValueField(wireName: r'action')
  String? get action;

  /// Exact resource_type (entity)
  @BuiltValueField(wireName: r'entity_type')
  String? get entityType;

  /// Resource id (entity)
  @BuiltValueField(wireName: r'entity_id')
  String? get entityId;

  /// School to search. Required for school administrators when they hold more than one school; must be a school they hold a role in. Ignored for the platform operator.
  @BuiltValueField(wireName: r'school_id')
  String? get schoolId;

  /// Tenant to search. Platform operator only; ignored for school administrators.
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Client intent id. A retry with the same id and filters returns the same snapshot; the same id with different filters is refused.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenantIsolationAuditSnapshotCreateDto._();

  factory TenantIsolationAuditSnapshotCreateDto([
    void updates(TenantIsolationAuditSnapshotCreateDtoBuilder b),
  ]) = _$TenantIsolationAuditSnapshotCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenantIsolationAuditSnapshotCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenantIsolationAuditSnapshotCreateDto> get serializer =>
      _$TenantIsolationAuditSnapshotCreateDtoSerializer();
}

class _$TenantIsolationAuditSnapshotCreateDtoSerializer
    implements PrimitiveSerializer<TenantIsolationAuditSnapshotCreateDto> {
  @override
  final Iterable<Type> types = const [
    TenantIsolationAuditSnapshotCreateDto,
    _$TenantIsolationAuditSnapshotCreateDto,
  ];

  @override
  final String wireName = r'TenantIsolationAuditSnapshotCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenantIsolationAuditSnapshotCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.createdFrom != null) {
      yield r'created_from';
      yield serializers.serialize(
        object.createdFrom,
        specifiedType: const FullType(String),
      );
    }
    if (object.createdTo != null) {
      yield r'created_to';
      yield serializers.serialize(
        object.createdTo,
        specifiedType: const FullType(String),
      );
    }
    if (object.actorId != null) {
      yield r'actor_id';
      yield serializers.serialize(
        object.actorId,
        specifiedType: const FullType(String),
      );
    }
    if (object.action != null) {
      yield r'action';
      yield serializers.serialize(
        object.action,
        specifiedType: const FullType(String),
      );
    }
    if (object.entityType != null) {
      yield r'entity_type';
      yield serializers.serialize(
        object.entityType,
        specifiedType: const FullType(String),
      );
    }
    if (object.entityId != null) {
      yield r'entity_id';
      yield serializers.serialize(
        object.entityId,
        specifiedType: const FullType(String),
      );
    }
    if (object.schoolId != null) {
      yield r'school_id';
      yield serializers.serialize(
        object.schoolId,
        specifiedType: const FullType(String),
      );
    }
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenantIsolationAuditSnapshotCreateDto object, {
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
    required TenantIsolationAuditSnapshotCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'created_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdFrom = valueDes;
          break;
        case r'created_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdTo = valueDes;
          break;
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorId = valueDes;
          break;
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.action = valueDes;
          break;
        case r'entity_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityType = valueDes;
          break;
        case r'entity_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityId = valueDes;
          break;
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenantIsolationAuditSnapshotCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenantIsolationAuditSnapshotCreateDtoBuilder();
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
