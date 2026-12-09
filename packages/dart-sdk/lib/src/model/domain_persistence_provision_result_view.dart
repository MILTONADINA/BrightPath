//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'domain_persistence_provision_result_view.g.dart';

/// DomainPersistenceProvisionResultView
///
/// Properties:
/// * [tenantId]
/// * [organizationIds]
/// * [state]
/// * [recoveryHint]
/// * [ownerState] - Bootstrap owner: INVITED_NOT_ACCEPTED until the invitation is accepted; no principal exists before ACCEPTED
/// * [ownerInvitationExpiresAt]
@BuiltValue()
abstract class DomainPersistenceProvisionResultView
    implements
        Built<
          DomainPersistenceProvisionResultView,
          DomainPersistenceProvisionResultViewBuilder
        > {
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  @BuiltValueField(wireName: r'organization_ids')
  BuiltList<String> get organizationIds;

  @BuiltValueField(wireName: r'state')
  DomainPersistenceProvisionResultViewStateEnum get state;
  // enum stateEnum {  PENDING,  COMMITTED,  ABANDONED,  FAILED,  };

  @BuiltValueField(wireName: r'recovery_hint')
  String? get recoveryHint;

  /// Bootstrap owner: INVITED_NOT_ACCEPTED until the invitation is accepted; no principal exists before ACCEPTED
  @BuiltValueField(wireName: r'owner_state')
  DomainPersistenceProvisionResultViewOwnerStateEnum? get ownerState;
  // enum ownerStateEnum {  INVITED_NOT_ACCEPTED,  ACCEPTED,  INVITATION_UNUSABLE,  };

  @BuiltValueField(wireName: r'owner_invitation_expires_at')
  DateTime? get ownerInvitationExpiresAt;

  DomainPersistenceProvisionResultView._();

  factory DomainPersistenceProvisionResultView([
    void updates(DomainPersistenceProvisionResultViewBuilder b),
  ]) = _$DomainPersistenceProvisionResultView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DomainPersistenceProvisionResultViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DomainPersistenceProvisionResultView> get serializer =>
      _$DomainPersistenceProvisionResultViewSerializer();
}

class _$DomainPersistenceProvisionResultViewSerializer
    implements PrimitiveSerializer<DomainPersistenceProvisionResultView> {
  @override
  final Iterable<Type> types = const [
    DomainPersistenceProvisionResultView,
    _$DomainPersistenceProvisionResultView,
  ];

  @override
  final String wireName = r'DomainPersistenceProvisionResultView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DomainPersistenceProvisionResultView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'organization_ids';
    yield serializers.serialize(
      object.organizationIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        DomainPersistenceProvisionResultViewStateEnum,
      ),
    );
    if (object.recoveryHint != null) {
      yield r'recovery_hint';
      yield serializers.serialize(
        object.recoveryHint,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.ownerState != null) {
      yield r'owner_state';
      yield serializers.serialize(
        object.ownerState,
        specifiedType: const FullType.nullable(
          DomainPersistenceProvisionResultViewOwnerStateEnum,
        ),
      );
    }
    if (object.ownerInvitationExpiresAt != null) {
      yield r'owner_invitation_expires_at';
      yield serializers.serialize(
        object.ownerInvitationExpiresAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DomainPersistenceProvisionResultView object, {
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
    required DomainPersistenceProvisionResultViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.tenantId = valueDes;
          break;
        case r'organization_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.organizationIds.replace(valueDes);
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DomainPersistenceProvisionResultViewStateEnum,
                    ),
                  )
                  as DomainPersistenceProvisionResultViewStateEnum;
          result.state = valueDes;
          break;
        case r'recovery_hint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.recoveryHint = valueDes;
          break;
        case r'owner_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      DomainPersistenceProvisionResultViewOwnerStateEnum,
                    ),
                  )
                  as DomainPersistenceProvisionResultViewOwnerStateEnum?;
          if (valueDes == null) continue;
          result.ownerState = valueDes;
          break;
        case r'owner_invitation_expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.ownerInvitationExpiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DomainPersistenceProvisionResultView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DomainPersistenceProvisionResultViewBuilder();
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

class DomainPersistenceProvisionResultViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const DomainPersistenceProvisionResultViewStateEnum PENDING =
      _$domainPersistenceProvisionResultViewStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'COMMITTED')
  static const DomainPersistenceProvisionResultViewStateEnum COMMITTED =
      _$domainPersistenceProvisionResultViewStateEnum_COMMITTED;
  @BuiltValueEnumConst(wireName: r'ABANDONED')
  static const DomainPersistenceProvisionResultViewStateEnum ABANDONED =
      _$domainPersistenceProvisionResultViewStateEnum_ABANDONED;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const DomainPersistenceProvisionResultViewStateEnum FAILED =
      _$domainPersistenceProvisionResultViewStateEnum_FAILED;

  static Serializer<DomainPersistenceProvisionResultViewStateEnum>
  get serializer => _$domainPersistenceProvisionResultViewStateEnumSerializer;

  const DomainPersistenceProvisionResultViewStateEnum._(String name)
    : super(name);

  static BuiltSet<DomainPersistenceProvisionResultViewStateEnum> get values =>
      _$domainPersistenceProvisionResultViewStateEnumValues;
  static DomainPersistenceProvisionResultViewStateEnum valueOf(String name) =>
      _$domainPersistenceProvisionResultViewStateEnumValueOf(name);
}

class DomainPersistenceProvisionResultViewOwnerStateEnum extends EnumClass {
  /// Bootstrap owner: INVITED_NOT_ACCEPTED until the invitation is accepted; no principal exists before ACCEPTED
  @BuiltValueEnumConst(wireName: r'INVITED_NOT_ACCEPTED')
  static const DomainPersistenceProvisionResultViewOwnerStateEnum
  INVITED_NOT_ACCEPTED =
      _$domainPersistenceProvisionResultViewOwnerStateEnum_INVITED_NOT_ACCEPTED;

  /// Bootstrap owner: INVITED_NOT_ACCEPTED until the invitation is accepted; no principal exists before ACCEPTED
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const DomainPersistenceProvisionResultViewOwnerStateEnum ACCEPTED =
      _$domainPersistenceProvisionResultViewOwnerStateEnum_ACCEPTED;

  /// Bootstrap owner: INVITED_NOT_ACCEPTED until the invitation is accepted; no principal exists before ACCEPTED
  @BuiltValueEnumConst(wireName: r'INVITATION_UNUSABLE')
  static const DomainPersistenceProvisionResultViewOwnerStateEnum
  INVITATION_UNUSABLE =
      _$domainPersistenceProvisionResultViewOwnerStateEnum_INVITATION_UNUSABLE;

  static Serializer<DomainPersistenceProvisionResultViewOwnerStateEnum>
  get serializer =>
      _$domainPersistenceProvisionResultViewOwnerStateEnumSerializer;

  const DomainPersistenceProvisionResultViewOwnerStateEnum._(String name)
    : super(name);

  static BuiltSet<DomainPersistenceProvisionResultViewOwnerStateEnum>
  get values => _$domainPersistenceProvisionResultViewOwnerStateEnumValues;
  static DomainPersistenceProvisionResultViewOwnerStateEnum valueOf(
    String name,
  ) => _$domainPersistenceProvisionResultViewOwnerStateEnumValueOf(name);
}
