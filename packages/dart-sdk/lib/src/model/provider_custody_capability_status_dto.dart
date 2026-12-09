//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_custody_capability_status_dto.g.dart';

/// ProviderCustodyCapabilityStatusDto
///
/// Properties:
/// * [catalogueOperationId]
/// * [provider]
/// * [country]
/// * [currency]
/// * [environment]
/// * [status]
/// * [newEffectsAdmitted]
/// * [denialReason]
/// * [reconciliationAdmitted]
@BuiltValue()
abstract class ProviderCustodyCapabilityStatusDto
    implements
        Built<
          ProviderCustodyCapabilityStatusDto,
          ProviderCustodyCapabilityStatusDtoBuilder
        > {
  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  @BuiltValueField(wireName: r'provider')
  String get provider;

  @BuiltValueField(wireName: r'country')
  String get country;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'environment')
  ProviderCustodyCapabilityStatusDtoEnvironmentEnum get environment;
  // enum environmentEnum {  sandbox,  live,  };

  @BuiltValueField(wireName: r'status')
  ProviderCustodyCapabilityStatusDtoStatusEnum get status;
  // enum statusEnum {  ENABLED,  LIVE_PENDING_RELEASE,  SANDBOX,  NEEDS_REVALIDATION,  DISABLED,  CANDIDATE,  };

  @BuiltValueField(wireName: r'new_effects_admitted')
  bool get newEffectsAdmitted;

  @BuiltValueField(wireName: r'denial_reason')
  String? get denialReason;

  @BuiltValueField(wireName: r'reconciliation_admitted')
  bool get reconciliationAdmitted;

  ProviderCustodyCapabilityStatusDto._();

  factory ProviderCustodyCapabilityStatusDto([
    void updates(ProviderCustodyCapabilityStatusDtoBuilder b),
  ]) = _$ProviderCustodyCapabilityStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderCustodyCapabilityStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderCustodyCapabilityStatusDto> get serializer =>
      _$ProviderCustodyCapabilityStatusDtoSerializer();
}

class _$ProviderCustodyCapabilityStatusDtoSerializer
    implements PrimitiveSerializer<ProviderCustodyCapabilityStatusDto> {
  @override
  final Iterable<Type> types = const [
    ProviderCustodyCapabilityStatusDto,
    _$ProviderCustodyCapabilityStatusDto,
  ];

  @override
  final String wireName = r'ProviderCustodyCapabilityStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderCustodyCapabilityStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(String),
    );
    yield r'country';
    yield serializers.serialize(
      object.country,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(
        ProviderCustodyCapabilityStatusDtoEnvironmentEnum,
      ),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        ProviderCustodyCapabilityStatusDtoStatusEnum,
      ),
    );
    yield r'new_effects_admitted';
    yield serializers.serialize(
      object.newEffectsAdmitted,
      specifiedType: const FullType(bool),
    );
    yield r'denial_reason';
    yield object.denialReason == null
        ? null
        : serializers.serialize(
            object.denialReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reconciliation_admitted';
    yield serializers.serialize(
      object.reconciliationAdmitted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderCustodyCapabilityStatusDto object, {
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
    required ProviderCustodyCapabilityStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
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
        case r'country':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.country = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderCustodyCapabilityStatusDtoEnvironmentEnum,
                    ),
                  )
                  as ProviderCustodyCapabilityStatusDtoEnvironmentEnum;
          result.environment = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderCustodyCapabilityStatusDtoStatusEnum,
                    ),
                  )
                  as ProviderCustodyCapabilityStatusDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'new_effects_admitted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.newEffectsAdmitted = valueDes;
          break;
        case r'denial_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.denialReason = valueDes;
          break;
        case r'reconciliation_admitted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reconciliationAdmitted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderCustodyCapabilityStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderCustodyCapabilityStatusDtoBuilder();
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

class ProviderCustodyCapabilityStatusDtoEnvironmentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sandbox')
  static const ProviderCustodyCapabilityStatusDtoEnvironmentEnum sandbox =
      _$providerCustodyCapabilityStatusDtoEnvironmentEnum_sandbox;
  @BuiltValueEnumConst(wireName: r'live')
  static const ProviderCustodyCapabilityStatusDtoEnvironmentEnum live =
      _$providerCustodyCapabilityStatusDtoEnvironmentEnum_live;

  static Serializer<ProviderCustodyCapabilityStatusDtoEnvironmentEnum>
  get serializer =>
      _$providerCustodyCapabilityStatusDtoEnvironmentEnumSerializer;

  const ProviderCustodyCapabilityStatusDtoEnvironmentEnum._(String name)
    : super(name);

  static BuiltSet<ProviderCustodyCapabilityStatusDtoEnvironmentEnum>
  get values => _$providerCustodyCapabilityStatusDtoEnvironmentEnumValues;
  static ProviderCustodyCapabilityStatusDtoEnvironmentEnum valueOf(
    String name,
  ) => _$providerCustodyCapabilityStatusDtoEnvironmentEnumValueOf(name);
}

class ProviderCustodyCapabilityStatusDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const ProviderCustodyCapabilityStatusDtoStatusEnum ENABLED =
      _$providerCustodyCapabilityStatusDtoStatusEnum_ENABLED;
  @BuiltValueEnumConst(wireName: r'LIVE_PENDING_RELEASE')
  static const ProviderCustodyCapabilityStatusDtoStatusEnum
  LIVE_PENDING_RELEASE =
      _$providerCustodyCapabilityStatusDtoStatusEnum_LIVE_PENDING_RELEASE;
  @BuiltValueEnumConst(wireName: r'SANDBOX')
  static const ProviderCustodyCapabilityStatusDtoStatusEnum SANDBOX =
      _$providerCustodyCapabilityStatusDtoStatusEnum_SANDBOX;
  @BuiltValueEnumConst(wireName: r'NEEDS_REVALIDATION')
  static const ProviderCustodyCapabilityStatusDtoStatusEnum NEEDS_REVALIDATION =
      _$providerCustodyCapabilityStatusDtoStatusEnum_NEEDS_REVALIDATION;
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const ProviderCustodyCapabilityStatusDtoStatusEnum DISABLED =
      _$providerCustodyCapabilityStatusDtoStatusEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'CANDIDATE')
  static const ProviderCustodyCapabilityStatusDtoStatusEnum CANDIDATE =
      _$providerCustodyCapabilityStatusDtoStatusEnum_CANDIDATE;

  static Serializer<ProviderCustodyCapabilityStatusDtoStatusEnum>
  get serializer => _$providerCustodyCapabilityStatusDtoStatusEnumSerializer;

  const ProviderCustodyCapabilityStatusDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<ProviderCustodyCapabilityStatusDtoStatusEnum> get values =>
      _$providerCustodyCapabilityStatusDtoStatusEnumValues;
  static ProviderCustodyCapabilityStatusDtoStatusEnum valueOf(String name) =>
      _$providerCustodyCapabilityStatusDtoStatusEnumValueOf(name);
}
