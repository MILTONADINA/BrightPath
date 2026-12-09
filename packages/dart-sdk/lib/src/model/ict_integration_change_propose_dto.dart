//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_integration_change_propose_dto.g.dart';

/// IctIntegrationChangeProposeDto
///
/// Properties:
/// * [intentId] - Client intent id (ZERO_OR_ONE)
/// * [serviceId] - ICT service record the change targets
/// * [providerAccountRef] - Opaque reference to the exact provider account; never a credential
/// * [environment] - Opaque reference to the exact environment
/// * [configurationRef] - Opaque reference to the approved configuration; never the configuration secret
@BuiltValue()
abstract class IctIntegrationChangeProposeDto
    implements
        Built<
          IctIntegrationChangeProposeDto,
          IctIntegrationChangeProposeDtoBuilder
        > {
  /// Client intent id (ZERO_OR_ONE)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// ICT service record the change targets
  @BuiltValueField(wireName: r'service_id')
  String get serviceId;

  /// Opaque reference to the exact provider account; never a credential
  @BuiltValueField(wireName: r'provider_account_ref')
  String get providerAccountRef;

  /// Opaque reference to the exact environment
  @BuiltValueField(wireName: r'environment')
  String get environment;

  /// Opaque reference to the approved configuration; never the configuration secret
  @BuiltValueField(wireName: r'configuration_ref')
  String get configurationRef;

  IctIntegrationChangeProposeDto._();

  factory IctIntegrationChangeProposeDto([
    void updates(IctIntegrationChangeProposeDtoBuilder b),
  ]) = _$IctIntegrationChangeProposeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctIntegrationChangeProposeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctIntegrationChangeProposeDto> get serializer =>
      _$IctIntegrationChangeProposeDtoSerializer();
}

class _$IctIntegrationChangeProposeDtoSerializer
    implements PrimitiveSerializer<IctIntegrationChangeProposeDto> {
  @override
  final Iterable<Type> types = const [
    IctIntegrationChangeProposeDto,
    _$IctIntegrationChangeProposeDto,
  ];

  @override
  final String wireName = r'IctIntegrationChangeProposeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctIntegrationChangeProposeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'service_id';
    yield serializers.serialize(
      object.serviceId,
      specifiedType: const FullType(String),
    );
    yield r'provider_account_ref';
    yield serializers.serialize(
      object.providerAccountRef,
      specifiedType: const FullType(String),
    );
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(String),
    );
    yield r'configuration_ref';
    yield serializers.serialize(
      object.configurationRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctIntegrationChangeProposeDto object, {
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
    required IctIntegrationChangeProposeDtoBuilder result,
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
        case r'service_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.serviceId = valueDes;
          break;
        case r'provider_account_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.providerAccountRef = valueDes;
          break;
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.environment = valueDes;
          break;
        case r'configuration_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.configurationRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctIntegrationChangeProposeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctIntegrationChangeProposeDtoBuilder();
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
