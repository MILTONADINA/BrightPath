//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/api_dto_errors_integration_status_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_integrations_response_dto.g.dart';

/// ApiDtoErrorsIntegrationsResponseDto
///
/// Properties:
/// * [integrations]
/// * [sandboxCount]
@BuiltValue()
abstract class ApiDtoErrorsIntegrationsResponseDto
    implements
        Built<
          ApiDtoErrorsIntegrationsResponseDto,
          ApiDtoErrorsIntegrationsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'integrations')
  BuiltList<ApiDtoErrorsIntegrationStatusDto> get integrations;

  @BuiltValueField(wireName: r'sandboxCount')
  int get sandboxCount;

  ApiDtoErrorsIntegrationsResponseDto._();

  factory ApiDtoErrorsIntegrationsResponseDto([
    void updates(ApiDtoErrorsIntegrationsResponseDtoBuilder b),
  ]) = _$ApiDtoErrorsIntegrationsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsIntegrationsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsIntegrationsResponseDto> get serializer =>
      _$ApiDtoErrorsIntegrationsResponseDtoSerializer();
}

class _$ApiDtoErrorsIntegrationsResponseDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsIntegrationsResponseDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsIntegrationsResponseDto,
    _$ApiDtoErrorsIntegrationsResponseDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsIntegrationsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsIntegrationsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'integrations';
    yield serializers.serialize(
      object.integrations,
      specifiedType: const FullType(BuiltList, [
        FullType(ApiDtoErrorsIntegrationStatusDto),
      ]),
    );
    yield r'sandboxCount';
    yield serializers.serialize(
      object.sandboxCount,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsIntegrationsResponseDto object, {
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
    required ApiDtoErrorsIntegrationsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'integrations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ApiDtoErrorsIntegrationStatusDto),
                    ]),
                  )
                  as BuiltList<ApiDtoErrorsIntegrationStatusDto>;
          result.integrations.replace(valueDes);
          break;
        case r'sandboxCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.sandboxCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsIntegrationsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsIntegrationsResponseDtoBuilder();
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
