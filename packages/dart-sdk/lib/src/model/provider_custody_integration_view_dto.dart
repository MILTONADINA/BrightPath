//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/provider_custody_capability_status_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_custody_integration_view_dto.g.dart';

/// ProviderCustodyIntegrationViewDto
///
/// Properties:
/// * [id]
/// * [integrationType]
/// * [provider]
/// * [isActive]
/// * [lastSyncedAt]
/// * [createdAt]
/// * [updatedAt]
/// * [custodyStatus]
/// * [candidate]
/// * [advertisedOperations]
/// * [capabilities]
/// * [revalidationRequired]
/// * [invalidatedDecisions]
@BuiltValue()
abstract class ProviderCustodyIntegrationViewDto
    implements
        Built<
          ProviderCustodyIntegrationViewDto,
          ProviderCustodyIntegrationViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'integration_type')
  String get integrationType;

  @BuiltValueField(wireName: r'provider')
  String get provider;

  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  @BuiltValueField(wireName: r'last_synced_at')
  DateTime? get lastSyncedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime? get updatedAt;

  @BuiltValueField(wireName: r'custody_status')
  ProviderCustodyIntegrationViewDtoCustodyStatusEnum get custodyStatus;
  // enum custodyStatusEnum {  ENABLED,  LIVE_PENDING_RELEASE,  SANDBOX,  NEEDS_REVALIDATION,  DISABLED,  CANDIDATE,  };

  @BuiltValueField(wireName: r'candidate')
  bool get candidate;

  @BuiltValueField(wireName: r'advertised_operations')
  BuiltList<String> get advertisedOperations;

  @BuiltValueField(wireName: r'capabilities')
  BuiltList<ProviderCustodyCapabilityStatusDto> get capabilities;

  @BuiltValueField(wireName: r'revalidation_required')
  bool? get revalidationRequired;

  @BuiltValueField(wireName: r'invalidated_decisions')
  num? get invalidatedDecisions;

  ProviderCustodyIntegrationViewDto._();

  factory ProviderCustodyIntegrationViewDto([
    void updates(ProviderCustodyIntegrationViewDtoBuilder b),
  ]) = _$ProviderCustodyIntegrationViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderCustodyIntegrationViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderCustodyIntegrationViewDto> get serializer =>
      _$ProviderCustodyIntegrationViewDtoSerializer();
}

class _$ProviderCustodyIntegrationViewDtoSerializer
    implements PrimitiveSerializer<ProviderCustodyIntegrationViewDto> {
  @override
  final Iterable<Type> types = const [
    ProviderCustodyIntegrationViewDto,
    _$ProviderCustodyIntegrationViewDto,
  ];

  @override
  final String wireName = r'ProviderCustodyIntegrationViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderCustodyIntegrationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'integration_type';
    yield serializers.serialize(
      object.integrationType,
      specifiedType: const FullType(String),
    );
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(String),
    );
    yield r'is_active';
    yield object.isActive == null
        ? null
        : serializers.serialize(
            object.isActive,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'last_synced_at';
    yield object.lastSyncedAt == null
        ? null
        : serializers.serialize(
            object.lastSyncedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'updated_at';
    yield object.updatedAt == null
        ? null
        : serializers.serialize(
            object.updatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'custody_status';
    yield serializers.serialize(
      object.custodyStatus,
      specifiedType: const FullType(
        ProviderCustodyIntegrationViewDtoCustodyStatusEnum,
      ),
    );
    yield r'candidate';
    yield serializers.serialize(
      object.candidate,
      specifiedType: const FullType(bool),
    );
    yield r'advertised_operations';
    yield serializers.serialize(
      object.advertisedOperations,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'capabilities';
    yield serializers.serialize(
      object.capabilities,
      specifiedType: const FullType(BuiltList, [
        FullType(ProviderCustodyCapabilityStatusDto),
      ]),
    );
    if (object.revalidationRequired != null) {
      yield r'revalidation_required';
      yield serializers.serialize(
        object.revalidationRequired,
        specifiedType: const FullType(bool),
      );
    }
    if (object.invalidatedDecisions != null) {
      yield r'invalidated_decisions';
      yield serializers.serialize(
        object.invalidatedDecisions,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderCustodyIntegrationViewDto object, {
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
    required ProviderCustodyIntegrationViewDtoBuilder result,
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
        case r'integration_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.integrationType = valueDes;
          break;
        case r'provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provider = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.isActive = valueDes;
          break;
        case r'last_synced_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.lastSyncedAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.updatedAt = valueDes;
          break;
        case r'custody_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderCustodyIntegrationViewDtoCustodyStatusEnum,
                    ),
                  )
                  as ProviderCustodyIntegrationViewDtoCustodyStatusEnum;
          result.custodyStatus = valueDes;
          break;
        case r'candidate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.candidate = valueDes;
          break;
        case r'advertised_operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.advertisedOperations.replace(valueDes);
          break;
        case r'capabilities':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ProviderCustodyCapabilityStatusDto),
                    ]),
                  )
                  as BuiltList<ProviderCustodyCapabilityStatusDto>;
          result.capabilities.replace(valueDes);
          break;
        case r'revalidation_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.revalidationRequired = valueDes;
          break;
        case r'invalidated_decisions':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.invalidatedDecisions = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderCustodyIntegrationViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderCustodyIntegrationViewDtoBuilder();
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

class ProviderCustodyIntegrationViewDtoCustodyStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const ProviderCustodyIntegrationViewDtoCustodyStatusEnum ENABLED =
      _$providerCustodyIntegrationViewDtoCustodyStatusEnum_ENABLED;
  @BuiltValueEnumConst(wireName: r'LIVE_PENDING_RELEASE')
  static const ProviderCustodyIntegrationViewDtoCustodyStatusEnum
  LIVE_PENDING_RELEASE =
      _$providerCustodyIntegrationViewDtoCustodyStatusEnum_LIVE_PENDING_RELEASE;
  @BuiltValueEnumConst(wireName: r'SANDBOX')
  static const ProviderCustodyIntegrationViewDtoCustodyStatusEnum SANDBOX =
      _$providerCustodyIntegrationViewDtoCustodyStatusEnum_SANDBOX;
  @BuiltValueEnumConst(wireName: r'NEEDS_REVALIDATION')
  static const ProviderCustodyIntegrationViewDtoCustodyStatusEnum
  NEEDS_REVALIDATION =
      _$providerCustodyIntegrationViewDtoCustodyStatusEnum_NEEDS_REVALIDATION;
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const ProviderCustodyIntegrationViewDtoCustodyStatusEnum DISABLED =
      _$providerCustodyIntegrationViewDtoCustodyStatusEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'CANDIDATE')
  static const ProviderCustodyIntegrationViewDtoCustodyStatusEnum CANDIDATE =
      _$providerCustodyIntegrationViewDtoCustodyStatusEnum_CANDIDATE;

  static Serializer<ProviderCustodyIntegrationViewDtoCustodyStatusEnum>
  get serializer =>
      _$providerCustodyIntegrationViewDtoCustodyStatusEnumSerializer;

  const ProviderCustodyIntegrationViewDtoCustodyStatusEnum._(String name)
    : super(name);

  static BuiltSet<ProviderCustodyIntegrationViewDtoCustodyStatusEnum>
  get values => _$providerCustodyIntegrationViewDtoCustodyStatusEnumValues;
  static ProviderCustodyIntegrationViewDtoCustodyStatusEnum valueOf(
    String name,
  ) => _$providerCustodyIntegrationViewDtoCustodyStatusEnumValueOf(name);
}
