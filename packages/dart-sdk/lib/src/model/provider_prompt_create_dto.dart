//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_prompt_create_dto.g.dart';

/// ProviderPromptCreateDto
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
/// * [payerId] - Payer who receives the prompt
/// * [obligationRef] - Obligation (invoice) reference the prompt collects
@BuiltValue()
abstract class ProviderPromptCreateDto
    implements Built<ProviderPromptCreateDto, ProviderPromptCreateDtoBuilder> {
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
  ProviderPromptCreateDtoEnvironmentEnum get environment;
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

  /// Payer who receives the prompt
  @BuiltValueField(wireName: r'payer_id')
  String get payerId;

  /// Obligation (invoice) reference the prompt collects
  @BuiltValueField(wireName: r'obligation_ref')
  String get obligationRef;

  ProviderPromptCreateDto._();

  factory ProviderPromptCreateDto([
    void updates(ProviderPromptCreateDtoBuilder b),
  ]) = _$ProviderPromptCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderPromptCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderPromptCreateDto> get serializer =>
      _$ProviderPromptCreateDtoSerializer();
}

class _$ProviderPromptCreateDtoSerializer
    implements PrimitiveSerializer<ProviderPromptCreateDto> {
  @override
  final Iterable<Type> types = const [
    ProviderPromptCreateDto,
    _$ProviderPromptCreateDto,
  ];

  @override
  final String wireName = r'ProviderPromptCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderPromptCreateDto object, {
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
      specifiedType: const FullType(ProviderPromptCreateDtoEnvironmentEnum),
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
    yield r'obligation_ref';
    yield serializers.serialize(
      object.obligationRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderPromptCreateDto object, {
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
    required ProviderPromptCreateDtoBuilder result,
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
                      ProviderPromptCreateDtoEnvironmentEnum,
                    ),
                  )
                  as ProviderPromptCreateDtoEnvironmentEnum;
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
  ProviderPromptCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderPromptCreateDtoBuilder();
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

class ProviderPromptCreateDtoEnvironmentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SANDBOX')
  static const ProviderPromptCreateDtoEnvironmentEnum SANDBOX =
      _$providerPromptCreateDtoEnvironmentEnum_SANDBOX;
  @BuiltValueEnumConst(wireName: r'LIVE')
  static const ProviderPromptCreateDtoEnvironmentEnum LIVE =
      _$providerPromptCreateDtoEnvironmentEnum_LIVE;

  static Serializer<ProviderPromptCreateDtoEnvironmentEnum> get serializer =>
      _$providerPromptCreateDtoEnvironmentEnumSerializer;

  const ProviderPromptCreateDtoEnvironmentEnum._(String name) : super(name);

  static BuiltSet<ProviderPromptCreateDtoEnvironmentEnum> get values =>
      _$providerPromptCreateDtoEnvironmentEnumValues;
  static ProviderPromptCreateDtoEnvironmentEnum valueOf(String name) =>
      _$providerPromptCreateDtoEnvironmentEnumValueOf(name);
}
