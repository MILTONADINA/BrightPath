//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/provider_custody_country_gateway_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_custody_country_config_dto.g.dart';

/// ProviderCustodyCountryConfigDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [paymentGateways]
@BuiltValue()
abstract class ProviderCustodyCountryConfigDto
    implements
        Built<
          ProviderCustodyCountryConfigDto,
          ProviderCustodyCountryConfigDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'payment_gateways')
  BuiltList<ProviderCustodyCountryGatewayDto> get paymentGateways;

  ProviderCustodyCountryConfigDto._();

  factory ProviderCustodyCountryConfigDto([
    void updates(ProviderCustodyCountryConfigDtoBuilder b),
  ]) = _$ProviderCustodyCountryConfigDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderCustodyCountryConfigDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderCustodyCountryConfigDto> get serializer =>
      _$ProviderCustodyCountryConfigDtoSerializer();
}

class _$ProviderCustodyCountryConfigDtoSerializer
    implements PrimitiveSerializer<ProviderCustodyCountryConfigDto> {
  @override
  final Iterable<Type> types = const [
    ProviderCustodyCountryConfigDto,
    _$ProviderCustodyCountryConfigDto,
  ];

  @override
  final String wireName = r'ProviderCustodyCountryConfigDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderCustodyCountryConfigDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'payment_gateways';
    yield serializers.serialize(
      object.paymentGateways,
      specifiedType: const FullType(BuiltList, [
        FullType(ProviderCustodyCountryGatewayDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderCustodyCountryConfigDto object, {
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
    required ProviderCustodyCountryConfigDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'payment_gateways':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ProviderCustodyCountryGatewayDto),
                    ]),
                  )
                  as BuiltList<ProviderCustodyCountryGatewayDto>;
          result.paymentGateways.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderCustodyCountryConfigDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderCustodyCountryConfigDtoBuilder();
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
