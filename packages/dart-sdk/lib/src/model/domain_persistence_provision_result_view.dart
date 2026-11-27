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
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.tenantId = valueDes;
          break;
        case r'organization_ids':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.organizationIds.replace(valueDes);
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              DomainPersistenceProvisionResultViewStateEnum,
            ),
          ) as DomainPersistenceProvisionResultViewStateEnum;
          result.state = valueDes;
          break;
        case r'recovery_hint':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.recoveryHint = valueDes;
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
