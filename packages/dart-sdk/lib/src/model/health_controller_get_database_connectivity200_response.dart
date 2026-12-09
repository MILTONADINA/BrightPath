//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/api_dto_errors_database_connectivity_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'health_controller_get_database_connectivity200_response.g.dart';

/// HealthControllerGetDatabaseConnectivity200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class HealthControllerGetDatabaseConnectivity200Response
    implements
        Built<
          HealthControllerGetDatabaseConnectivity200Response,
          HealthControllerGetDatabaseConnectivity200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ApiDtoErrorsDatabaseConnectivityResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  HealthControllerGetDatabaseConnectivity200Response._();

  factory HealthControllerGetDatabaseConnectivity200Response([
    void updates(HealthControllerGetDatabaseConnectivity200ResponseBuilder b),
  ]) = _$HealthControllerGetDatabaseConnectivity200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    HealthControllerGetDatabaseConnectivity200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HealthControllerGetDatabaseConnectivity200Response>
  get serializer =>
      _$HealthControllerGetDatabaseConnectivity200ResponseSerializer();
}

class _$HealthControllerGetDatabaseConnectivity200ResponseSerializer
    implements
        PrimitiveSerializer<
          HealthControllerGetDatabaseConnectivity200Response
        > {
  @override
  final Iterable<Type> types = const [
    HealthControllerGetDatabaseConnectivity200Response,
    _$HealthControllerGetDatabaseConnectivity200Response,
  ];

  @override
  final String wireName = r'HealthControllerGetDatabaseConnectivity200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HealthControllerGetDatabaseConnectivity200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
        ApiDtoErrorsDatabaseConnectivityResponseDto,
      ),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    HealthControllerGetDatabaseConnectivity200Response object, {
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
    required HealthControllerGetDatabaseConnectivity200ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ApiDtoErrorsDatabaseConnectivityResponseDto,
                    ),
                  )
                  as ApiDtoErrorsDatabaseConnectivityResponseDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  HealthControllerGetDatabaseConnectivity200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HealthControllerGetDatabaseConnectivity200ResponseBuilder();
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
