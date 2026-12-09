//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_tokenization_session_dto.g.dart';

/// ProviderTokenizationSessionDto
///
/// Properties:
/// * [intentId] - Durable client intent id (idempotency identity)
/// * [organizationId] - ADR-006 leaf school
/// * [provider] - Provider id of the admitted decision
/// * [accountRef] - Provider account reference of the admitted decision
/// * [environment]
/// * [country] - ISO 3166-1 alpha-2
/// * [payerId] - Payer the opaque token is bound to
@BuiltValue()
abstract class ProviderTokenizationSessionDto
    implements
        Built<
          ProviderTokenizationSessionDto,
          ProviderTokenizationSessionDtoBuilder
        > {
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
  ProviderTokenizationSessionDtoEnvironmentEnum get environment;
  // enum environmentEnum {  SANDBOX,  LIVE,  };

  /// ISO 3166-1 alpha-2
  @BuiltValueField(wireName: r'country')
  String get country;

  /// Payer the opaque token is bound to
  @BuiltValueField(wireName: r'payer_id')
  String get payerId;

  ProviderTokenizationSessionDto._();

  factory ProviderTokenizationSessionDto([
    void updates(ProviderTokenizationSessionDtoBuilder b),
  ]) = _$ProviderTokenizationSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderTokenizationSessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderTokenizationSessionDto> get serializer =>
      _$ProviderTokenizationSessionDtoSerializer();
}

class _$ProviderTokenizationSessionDtoSerializer
    implements PrimitiveSerializer<ProviderTokenizationSessionDto> {
  @override
  final Iterable<Type> types = const [
    ProviderTokenizationSessionDto,
    _$ProviderTokenizationSessionDto,
  ];

  @override
  final String wireName = r'ProviderTokenizationSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderTokenizationSessionDto object, {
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
      specifiedType: const FullType(
        ProviderTokenizationSessionDtoEnvironmentEnum,
      ),
    );
    yield r'country';
    yield serializers.serialize(
      object.country,
      specifiedType: const FullType(String),
    );
    yield r'payer_id';
    yield serializers.serialize(
      object.payerId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderTokenizationSessionDto object, {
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
    required ProviderTokenizationSessionDtoBuilder result,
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
                      ProviderTokenizationSessionDtoEnvironmentEnum,
                    ),
                  )
                  as ProviderTokenizationSessionDtoEnvironmentEnum;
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
        case r'payer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.payerId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderTokenizationSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderTokenizationSessionDtoBuilder();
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

class ProviderTokenizationSessionDtoEnvironmentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SANDBOX')
  static const ProviderTokenizationSessionDtoEnvironmentEnum SANDBOX =
      _$providerTokenizationSessionDtoEnvironmentEnum_SANDBOX;
  @BuiltValueEnumConst(wireName: r'LIVE')
  static const ProviderTokenizationSessionDtoEnvironmentEnum LIVE =
      _$providerTokenizationSessionDtoEnvironmentEnum_LIVE;

  static Serializer<ProviderTokenizationSessionDtoEnvironmentEnum>
  get serializer => _$providerTokenizationSessionDtoEnvironmentEnumSerializer;

  const ProviderTokenizationSessionDtoEnvironmentEnum._(String name)
    : super(name);

  static BuiltSet<ProviderTokenizationSessionDtoEnvironmentEnum> get values =>
      _$providerTokenizationSessionDtoEnvironmentEnumValues;
  static ProviderTokenizationSessionDtoEnvironmentEnum valueOf(String name) =>
      _$providerTokenizationSessionDtoEnvironmentEnumValueOf(name);
}
