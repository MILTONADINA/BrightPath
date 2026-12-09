//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_custody_decision_view_dto.g.dart';

/// ProviderCustodyDecisionViewDto
///
/// Properties:
/// * [id]
/// * [scope]
/// * [catalogueOperationId]
/// * [provider]
/// * [productVersion]
/// * [country]
/// * [currency]
/// * [environment]
/// * [status]
/// * [evidenceDigest]
/// * [validFrom]
/// * [validTo]
@BuiltValue()
abstract class ProviderCustodyDecisionViewDto
    implements
        Built<
          ProviderCustodyDecisionViewDto,
          ProviderCustodyDecisionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'scope')
  ProviderCustodyDecisionViewDtoScopeEnum get scope;
  // enum scopeEnum {  tenant,  catalogue,  };

  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  @BuiltValueField(wireName: r'provider')
  String get provider;

  @BuiltValueField(wireName: r'product_version')
  String get productVersion;

  @BuiltValueField(wireName: r'country')
  String get country;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'environment')
  ProviderCustodyDecisionViewDtoEnvironmentEnum get environment;
  // enum environmentEnum {  sandbox,  live,  };

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'evidence_digest')
  String get evidenceDigest;

  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime? get validTo;

  ProviderCustodyDecisionViewDto._();

  factory ProviderCustodyDecisionViewDto([
    void updates(ProviderCustodyDecisionViewDtoBuilder b),
  ]) = _$ProviderCustodyDecisionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderCustodyDecisionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderCustodyDecisionViewDto> get serializer =>
      _$ProviderCustodyDecisionViewDtoSerializer();
}

class _$ProviderCustodyDecisionViewDtoSerializer
    implements PrimitiveSerializer<ProviderCustodyDecisionViewDto> {
  @override
  final Iterable<Type> types = const [
    ProviderCustodyDecisionViewDto,
    _$ProviderCustodyDecisionViewDto,
  ];

  @override
  final String wireName = r'ProviderCustodyDecisionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderCustodyDecisionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(ProviderCustodyDecisionViewDtoScopeEnum),
    );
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
    yield r'product_version';
    yield serializers.serialize(
      object.productVersion,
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
        ProviderCustodyDecisionViewDtoEnvironmentEnum,
      ),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'evidence_digest';
    yield serializers.serialize(
      object.evidenceDigest,
      specifiedType: const FullType(String),
    );
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'valid_to';
    yield object.validTo == null
        ? null
        : serializers.serialize(
            object.validTo,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderCustodyDecisionViewDto object, {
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
    required ProviderCustodyDecisionViewDtoBuilder result,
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
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderCustodyDecisionViewDtoScopeEnum,
                    ),
                  )
                  as ProviderCustodyDecisionViewDtoScopeEnum;
          result.scope = valueDes;
          break;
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
        case r'product_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.productVersion = valueDes;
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
                      ProviderCustodyDecisionViewDtoEnvironmentEnum,
                    ),
                  )
                  as ProviderCustodyDecisionViewDtoEnvironmentEnum;
          result.environment = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'evidence_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceDigest = valueDes;
          break;
        case r'valid_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.validTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderCustodyDecisionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderCustodyDecisionViewDtoBuilder();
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

class ProviderCustodyDecisionViewDtoScopeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'tenant')
  static const ProviderCustodyDecisionViewDtoScopeEnum tenant =
      _$providerCustodyDecisionViewDtoScopeEnum_tenant;
  @BuiltValueEnumConst(wireName: r'catalogue')
  static const ProviderCustodyDecisionViewDtoScopeEnum catalogue =
      _$providerCustodyDecisionViewDtoScopeEnum_catalogue;

  static Serializer<ProviderCustodyDecisionViewDtoScopeEnum> get serializer =>
      _$providerCustodyDecisionViewDtoScopeEnumSerializer;

  const ProviderCustodyDecisionViewDtoScopeEnum._(String name) : super(name);

  static BuiltSet<ProviderCustodyDecisionViewDtoScopeEnum> get values =>
      _$providerCustodyDecisionViewDtoScopeEnumValues;
  static ProviderCustodyDecisionViewDtoScopeEnum valueOf(String name) =>
      _$providerCustodyDecisionViewDtoScopeEnumValueOf(name);
}

class ProviderCustodyDecisionViewDtoEnvironmentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sandbox')
  static const ProviderCustodyDecisionViewDtoEnvironmentEnum sandbox =
      _$providerCustodyDecisionViewDtoEnvironmentEnum_sandbox;
  @BuiltValueEnumConst(wireName: r'live')
  static const ProviderCustodyDecisionViewDtoEnvironmentEnum live =
      _$providerCustodyDecisionViewDtoEnvironmentEnum_live;

  static Serializer<ProviderCustodyDecisionViewDtoEnvironmentEnum>
  get serializer => _$providerCustodyDecisionViewDtoEnvironmentEnumSerializer;

  const ProviderCustodyDecisionViewDtoEnvironmentEnum._(String name)
    : super(name);

  static BuiltSet<ProviderCustodyDecisionViewDtoEnvironmentEnum> get values =>
      _$providerCustodyDecisionViewDtoEnvironmentEnumValues;
  static ProviderCustodyDecisionViewDtoEnvironmentEnum valueOf(String name) =>
      _$providerCustodyDecisionViewDtoEnvironmentEnumValueOf(name);
}
