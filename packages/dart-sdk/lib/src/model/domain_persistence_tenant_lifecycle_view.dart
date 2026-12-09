//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'domain_persistence_tenant_lifecycle_view.g.dart';

/// DomainPersistenceTenantLifecycleView
///
/// Properties:
/// * [tenantId]
/// * [version]
/// * [fromState]
/// * [toState]
/// * [effectiveAt]
/// * [recordedAt]
@BuiltValue()
abstract class DomainPersistenceTenantLifecycleView
    implements
        Built<
          DomainPersistenceTenantLifecycleView,
          DomainPersistenceTenantLifecycleViewBuilder
        > {
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'from_state')
  DomainPersistenceTenantLifecycleViewFromStateEnum? get fromState;
  // enum fromStateEnum {  PENDING,  ACTIVE,  RESTRICTED,  SUSPENDED,  CANCELED,  ARCHIVED,  };

  @BuiltValueField(wireName: r'to_state')
  DomainPersistenceTenantLifecycleViewToStateEnum get toState;
  // enum toStateEnum {  PENDING,  ACTIVE,  RESTRICTED,  SUSPENDED,  CANCELED,  ARCHIVED,  };

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  DomainPersistenceTenantLifecycleView._();

  factory DomainPersistenceTenantLifecycleView([
    void updates(DomainPersistenceTenantLifecycleViewBuilder b),
  ]) = _$DomainPersistenceTenantLifecycleView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DomainPersistenceTenantLifecycleViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DomainPersistenceTenantLifecycleView> get serializer =>
      _$DomainPersistenceTenantLifecycleViewSerializer();
}

class _$DomainPersistenceTenantLifecycleViewSerializer
    implements PrimitiveSerializer<DomainPersistenceTenantLifecycleView> {
  @override
  final Iterable<Type> types = const [
    DomainPersistenceTenantLifecycleView,
    _$DomainPersistenceTenantLifecycleView,
  ];

  @override
  final String wireName = r'DomainPersistenceTenantLifecycleView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DomainPersistenceTenantLifecycleView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    if (object.fromState != null) {
      yield r'from_state';
      yield serializers.serialize(
        object.fromState,
        specifiedType: const FullType.nullable(
          DomainPersistenceTenantLifecycleViewFromStateEnum,
        ),
      );
    }
    yield r'to_state';
    yield serializers.serialize(
      object.toState,
      specifiedType: const FullType(
        DomainPersistenceTenantLifecycleViewToStateEnum,
      ),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DomainPersistenceTenantLifecycleView object, {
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
    required DomainPersistenceTenantLifecycleViewBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'from_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      DomainPersistenceTenantLifecycleViewFromStateEnum,
                    ),
                  )
                  as DomainPersistenceTenantLifecycleViewFromStateEnum?;
          if (valueDes == null) continue;
          result.fromState = valueDes;
          break;
        case r'to_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DomainPersistenceTenantLifecycleViewToStateEnum,
                    ),
                  )
                  as DomainPersistenceTenantLifecycleViewToStateEnum;
          result.toState = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DomainPersistenceTenantLifecycleView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DomainPersistenceTenantLifecycleViewBuilder();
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

class DomainPersistenceTenantLifecycleViewFromStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const DomainPersistenceTenantLifecycleViewFromStateEnum PENDING =
      _$domainPersistenceTenantLifecycleViewFromStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const DomainPersistenceTenantLifecycleViewFromStateEnum ACTIVE =
      _$domainPersistenceTenantLifecycleViewFromStateEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'RESTRICTED')
  static const DomainPersistenceTenantLifecycleViewFromStateEnum RESTRICTED =
      _$domainPersistenceTenantLifecycleViewFromStateEnum_RESTRICTED;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const DomainPersistenceTenantLifecycleViewFromStateEnum SUSPENDED =
      _$domainPersistenceTenantLifecycleViewFromStateEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'CANCELED')
  static const DomainPersistenceTenantLifecycleViewFromStateEnum CANCELED =
      _$domainPersistenceTenantLifecycleViewFromStateEnum_CANCELED;
  @BuiltValueEnumConst(wireName: r'ARCHIVED')
  static const DomainPersistenceTenantLifecycleViewFromStateEnum ARCHIVED =
      _$domainPersistenceTenantLifecycleViewFromStateEnum_ARCHIVED;

  static Serializer<DomainPersistenceTenantLifecycleViewFromStateEnum>
  get serializer =>
      _$domainPersistenceTenantLifecycleViewFromStateEnumSerializer;

  const DomainPersistenceTenantLifecycleViewFromStateEnum._(String name)
    : super(name);

  static BuiltSet<DomainPersistenceTenantLifecycleViewFromStateEnum>
  get values => _$domainPersistenceTenantLifecycleViewFromStateEnumValues;
  static DomainPersistenceTenantLifecycleViewFromStateEnum valueOf(
    String name,
  ) => _$domainPersistenceTenantLifecycleViewFromStateEnumValueOf(name);
}

class DomainPersistenceTenantLifecycleViewToStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const DomainPersistenceTenantLifecycleViewToStateEnum PENDING =
      _$domainPersistenceTenantLifecycleViewToStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const DomainPersistenceTenantLifecycleViewToStateEnum ACTIVE =
      _$domainPersistenceTenantLifecycleViewToStateEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'RESTRICTED')
  static const DomainPersistenceTenantLifecycleViewToStateEnum RESTRICTED =
      _$domainPersistenceTenantLifecycleViewToStateEnum_RESTRICTED;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const DomainPersistenceTenantLifecycleViewToStateEnum SUSPENDED =
      _$domainPersistenceTenantLifecycleViewToStateEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'CANCELED')
  static const DomainPersistenceTenantLifecycleViewToStateEnum CANCELED =
      _$domainPersistenceTenantLifecycleViewToStateEnum_CANCELED;
  @BuiltValueEnumConst(wireName: r'ARCHIVED')
  static const DomainPersistenceTenantLifecycleViewToStateEnum ARCHIVED =
      _$domainPersistenceTenantLifecycleViewToStateEnum_ARCHIVED;

  static Serializer<DomainPersistenceTenantLifecycleViewToStateEnum>
  get serializer => _$domainPersistenceTenantLifecycleViewToStateEnumSerializer;

  const DomainPersistenceTenantLifecycleViewToStateEnum._(String name)
    : super(name);

  static BuiltSet<DomainPersistenceTenantLifecycleViewToStateEnum> get values =>
      _$domainPersistenceTenantLifecycleViewToStateEnumValues;
  static DomainPersistenceTenantLifecycleViewToStateEnum valueOf(String name) =>
      _$domainPersistenceTenantLifecycleViewToStateEnumValueOf(name);
}
