//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/integrations_provider_custody_report_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'integrations_save_credentials_result_dto.g.dart';

/// IntegrationsSaveCredentialsResultDto
///
/// Properties:
/// * [id]
/// * [providerCustody] - Present for decision-gated providers only
@BuiltValue()
abstract class IntegrationsSaveCredentialsResultDto
    implements
        Built<
          IntegrationsSaveCredentialsResultDto,
          IntegrationsSaveCredentialsResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Present for decision-gated providers only
  @BuiltValueField(wireName: r'provider_custody')
  IntegrationsProviderCustodyReportDto? get providerCustody;

  IntegrationsSaveCredentialsResultDto._();

  factory IntegrationsSaveCredentialsResultDto([
    void updates(IntegrationsSaveCredentialsResultDtoBuilder b),
  ]) = _$IntegrationsSaveCredentialsResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IntegrationsSaveCredentialsResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IntegrationsSaveCredentialsResultDto> get serializer =>
      _$IntegrationsSaveCredentialsResultDtoSerializer();
}

class _$IntegrationsSaveCredentialsResultDtoSerializer
    implements PrimitiveSerializer<IntegrationsSaveCredentialsResultDto> {
  @override
  final Iterable<Type> types = const [
    IntegrationsSaveCredentialsResultDto,
    _$IntegrationsSaveCredentialsResultDto,
  ];

  @override
  final String wireName = r'IntegrationsSaveCredentialsResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IntegrationsSaveCredentialsResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    if (object.providerCustody != null) {
      yield r'provider_custody';
      yield serializers.serialize(
        object.providerCustody,
        specifiedType: const FullType.nullable(
          IntegrationsProviderCustodyReportDto,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IntegrationsSaveCredentialsResultDto object, {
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
    required IntegrationsSaveCredentialsResultDtoBuilder result,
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
        case r'provider_custody':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      IntegrationsProviderCustodyReportDto,
                    ),
                  )
                  as IntegrationsProviderCustodyReportDto?;
          if (valueDes == null) continue;
          result.providerCustody.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IntegrationsSaveCredentialsResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IntegrationsSaveCredentialsResultDtoBuilder();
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
