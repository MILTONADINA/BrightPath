//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_data_exchange_diagnostics_environment_dto.g.dart';

/// ProviderDataExchangeDiagnosticsEnvironmentDto
///
/// Properties:
/// * [environment]
@BuiltValue()
abstract class ProviderDataExchangeDiagnosticsEnvironmentDto
    implements
        Built<
          ProviderDataExchangeDiagnosticsEnvironmentDto,
          ProviderDataExchangeDiagnosticsEnvironmentDtoBuilder
        > {
  @BuiltValueField(wireName: r'environment')
  String get environment;

  ProviderDataExchangeDiagnosticsEnvironmentDto._();

  factory ProviderDataExchangeDiagnosticsEnvironmentDto([
    void updates(ProviderDataExchangeDiagnosticsEnvironmentDtoBuilder b),
  ]) = _$ProviderDataExchangeDiagnosticsEnvironmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ProviderDataExchangeDiagnosticsEnvironmentDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderDataExchangeDiagnosticsEnvironmentDto>
  get serializer => _$ProviderDataExchangeDiagnosticsEnvironmentDtoSerializer();
}

class _$ProviderDataExchangeDiagnosticsEnvironmentDtoSerializer
    implements
        PrimitiveSerializer<ProviderDataExchangeDiagnosticsEnvironmentDto> {
  @override
  final Iterable<Type> types = const [
    ProviderDataExchangeDiagnosticsEnvironmentDto,
    _$ProviderDataExchangeDiagnosticsEnvironmentDto,
  ];

  @override
  final String wireName = r'ProviderDataExchangeDiagnosticsEnvironmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderDataExchangeDiagnosticsEnvironmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderDataExchangeDiagnosticsEnvironmentDto object, {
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
    required ProviderDataExchangeDiagnosticsEnvironmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.environment = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderDataExchangeDiagnosticsEnvironmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderDataExchangeDiagnosticsEnvironmentDtoBuilder();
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
