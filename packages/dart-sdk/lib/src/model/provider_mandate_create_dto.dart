//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_mandate_create_dto.g.dart';

/// ProviderMandateCreateDto
///
/// Properties:
/// * [intentId] - Durable client intent id (idempotency identity)
/// * [organizationId] - ADR-006 leaf school
/// * [provider] - Provider id of the admitted decision
/// * [accountRef] - Provider account reference of the admitted decision
/// * [environment]
/// * [country] - ISO 3166-1 alpha-2
/// * [amountMinor] - Positive integer minor units, as a string
/// * [currency] - ISO 4217 currency
/// * [payerId] - Payer the mandate debits
/// * [obligationRef] - Obligation (invoice or plan) reference
@BuiltValue()
abstract class ProviderMandateCreateDto
    implements
        Built<ProviderMandateCreateDto, ProviderMandateCreateDtoBuilder> {
  /// Durable client intent id (idempotency identity)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// ADR-006 leaf school
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Provider id of the admitted decision
  @BuiltValueField(wireName: r'provider')
  String get provider;

  /// Provider account reference of the admitted decision
  @BuiltValueField(wireName: r'account_ref')
  String get accountRef;

  @BuiltValueField(wireName: r'environment')
  ProviderMandateCreateDtoEnvironmentEnum get environment;
  // enum environmentEnum {  SANDBOX,  LIVE,  };

  /// ISO 3166-1 alpha-2
  @BuiltValueField(wireName: r'country')
  String get country;

  /// Positive integer minor units, as a string
  @BuiltValueField(wireName: r'amount_minor')
  String get amountMinor;

  /// ISO 4217 currency
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Payer the mandate debits
  @BuiltValueField(wireName: r'payer_id')
  String get payerId;

  /// Obligation (invoice or plan) reference
  @BuiltValueField(wireName: r'obligation_ref')
  String? get obligationRef;

  ProviderMandateCreateDto._();

  factory ProviderMandateCreateDto([
    void updates(ProviderMandateCreateDtoBuilder b),
  ]) = _$ProviderMandateCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderMandateCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderMandateCreateDto> get serializer =>
      _$ProviderMandateCreateDtoSerializer();
}

class _$ProviderMandateCreateDtoSerializer
    implements PrimitiveSerializer<ProviderMandateCreateDto> {
  @override
  final Iterable<Type> types = const [
    ProviderMandateCreateDto,
    _$ProviderMandateCreateDto,
  ];

  @override
  final String wireName = r'ProviderMandateCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderMandateCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(String),
    );
    yield r'account_ref';
    yield serializers.serialize(
      object.accountRef,
      specifiedType: const FullType(String),
    );
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(ProviderMandateCreateDtoEnvironmentEnum),
    );
    yield r'country';
    yield serializers.serialize(
      object.country,
      specifiedType: const FullType(String),
    );
    yield r'amount_minor';
    yield serializers.serialize(
      object.amountMinor,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'payer_id';
    yield serializers.serialize(
      object.payerId,
      specifiedType: const FullType(String),
    );
    if (object.obligationRef != null) {
      yield r'obligation_ref';
      yield serializers.serialize(
        object.obligationRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderMandateCreateDto object, {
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
    required ProviderMandateCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'account_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accountRef = valueDes;
          break;
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderMandateCreateDtoEnvironmentEnum,
                    ),
                  )
                  as ProviderMandateCreateDtoEnvironmentEnum;
          result.environment = valueDes;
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
        case r'amount_minor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amountMinor = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'payer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.payerId = valueDes;
          break;
        case r'obligation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.obligationRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderMandateCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderMandateCreateDtoBuilder();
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

class ProviderMandateCreateDtoEnvironmentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SANDBOX')
  static const ProviderMandateCreateDtoEnvironmentEnum SANDBOX =
      _$providerMandateCreateDtoEnvironmentEnum_SANDBOX;
  @BuiltValueEnumConst(wireName: r'LIVE')
  static const ProviderMandateCreateDtoEnvironmentEnum LIVE =
      _$providerMandateCreateDtoEnvironmentEnum_LIVE;

  static Serializer<ProviderMandateCreateDtoEnvironmentEnum> get serializer =>
      _$providerMandateCreateDtoEnvironmentEnumSerializer;

  const ProviderMandateCreateDtoEnvironmentEnum._(String name) : super(name);

  static BuiltSet<ProviderMandateCreateDtoEnvironmentEnum> get values =>
      _$providerMandateCreateDtoEnvironmentEnumValues;
  static ProviderMandateCreateDtoEnvironmentEnum valueOf(String name) =>
      _$providerMandateCreateDtoEnvironmentEnumValueOf(name);
}
