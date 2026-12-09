//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_custody_country_gateway_dto.g.dart';

/// ProviderCustodyCountryGatewayDto
///
/// Properties:
/// * [provider]
/// * [name]
/// * [isActive]
/// * [custodyStatus]
/// * [advertisedOperations]
@BuiltValue()
abstract class ProviderCustodyCountryGatewayDto
    implements
        Built<
          ProviderCustodyCountryGatewayDto,
          ProviderCustodyCountryGatewayDtoBuilder
        > {
  @BuiltValueField(wireName: r'provider')
  String get provider;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'is_active')
  bool get isActive;

  @BuiltValueField(wireName: r'custody_status')
  ProviderCustodyCountryGatewayDtoCustodyStatusEnum get custodyStatus;
  // enum custodyStatusEnum {  ENABLED,  LIVE_PENDING_RELEASE,  SANDBOX,  NEEDS_REVALIDATION,  DISABLED,  CANDIDATE,  };

  @BuiltValueField(wireName: r'advertised_operations')
  BuiltList<String> get advertisedOperations;

  ProviderCustodyCountryGatewayDto._();

  factory ProviderCustodyCountryGatewayDto([
    void updates(ProviderCustodyCountryGatewayDtoBuilder b),
  ]) = _$ProviderCustodyCountryGatewayDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderCustodyCountryGatewayDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderCustodyCountryGatewayDto> get serializer =>
      _$ProviderCustodyCountryGatewayDtoSerializer();
}

class _$ProviderCustodyCountryGatewayDtoSerializer
    implements PrimitiveSerializer<ProviderCustodyCountryGatewayDto> {
  @override
  final Iterable<Type> types = const [
    ProviderCustodyCountryGatewayDto,
    _$ProviderCustodyCountryGatewayDto,
  ];

  @override
  final String wireName = r'ProviderCustodyCountryGatewayDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderCustodyCountryGatewayDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'is_active';
    yield serializers.serialize(
      object.isActive,
      specifiedType: const FullType(bool),
    );
    yield r'custody_status';
    yield serializers.serialize(
      object.custodyStatus,
      specifiedType: const FullType(
        ProviderCustodyCountryGatewayDtoCustodyStatusEnum,
      ),
    );
    yield r'advertised_operations';
    yield serializers.serialize(
      object.advertisedOperations,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderCustodyCountryGatewayDto object, {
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
    required ProviderCustodyCountryGatewayDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provider = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        case r'custody_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ProviderCustodyCountryGatewayDtoCustodyStatusEnum,
                    ),
                  )
                  as ProviderCustodyCountryGatewayDtoCustodyStatusEnum;
          result.custodyStatus = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderCustodyCountryGatewayDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderCustodyCountryGatewayDtoBuilder();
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

class ProviderCustodyCountryGatewayDtoCustodyStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const ProviderCustodyCountryGatewayDtoCustodyStatusEnum ENABLED =
      _$providerCustodyCountryGatewayDtoCustodyStatusEnum_ENABLED;
  @BuiltValueEnumConst(wireName: r'LIVE_PENDING_RELEASE')
  static const ProviderCustodyCountryGatewayDtoCustodyStatusEnum
  LIVE_PENDING_RELEASE =
      _$providerCustodyCountryGatewayDtoCustodyStatusEnum_LIVE_PENDING_RELEASE;
  @BuiltValueEnumConst(wireName: r'SANDBOX')
  static const ProviderCustodyCountryGatewayDtoCustodyStatusEnum SANDBOX =
      _$providerCustodyCountryGatewayDtoCustodyStatusEnum_SANDBOX;
  @BuiltValueEnumConst(wireName: r'NEEDS_REVALIDATION')
  static const ProviderCustodyCountryGatewayDtoCustodyStatusEnum
  NEEDS_REVALIDATION =
      _$providerCustodyCountryGatewayDtoCustodyStatusEnum_NEEDS_REVALIDATION;
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const ProviderCustodyCountryGatewayDtoCustodyStatusEnum DISABLED =
      _$providerCustodyCountryGatewayDtoCustodyStatusEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'CANDIDATE')
  static const ProviderCustodyCountryGatewayDtoCustodyStatusEnum CANDIDATE =
      _$providerCustodyCountryGatewayDtoCustodyStatusEnum_CANDIDATE;

  static Serializer<ProviderCustodyCountryGatewayDtoCustodyStatusEnum>
  get serializer =>
      _$providerCustodyCountryGatewayDtoCustodyStatusEnumSerializer;

  const ProviderCustodyCountryGatewayDtoCustodyStatusEnum._(String name)
    : super(name);

  static BuiltSet<ProviderCustodyCountryGatewayDtoCustodyStatusEnum>
  get values => _$providerCustodyCountryGatewayDtoCustodyStatusEnumValues;
  static ProviderCustodyCountryGatewayDtoCustodyStatusEnum valueOf(
    String name,
  ) => _$providerCustodyCountryGatewayDtoCustodyStatusEnumValueOf(name);
}
