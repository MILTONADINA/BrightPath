//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/api_dto_errors_security_check_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'health_admin_checks_controller_check_security200_response.g.dart';

/// HealthAdminChecksControllerCheckSecurity200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class HealthAdminChecksControllerCheckSecurity200Response
    implements
        Built<
          HealthAdminChecksControllerCheckSecurity200Response,
          HealthAdminChecksControllerCheckSecurity200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ApiDtoErrorsSecurityCheckResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  HealthAdminChecksControllerCheckSecurity200Response._();

  factory HealthAdminChecksControllerCheckSecurity200Response([
    void updates(HealthAdminChecksControllerCheckSecurity200ResponseBuilder b),
  ]) = _$HealthAdminChecksControllerCheckSecurity200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    HealthAdminChecksControllerCheckSecurity200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HealthAdminChecksControllerCheckSecurity200Response>
  get serializer =>
      _$HealthAdminChecksControllerCheckSecurity200ResponseSerializer();
}

class _$HealthAdminChecksControllerCheckSecurity200ResponseSerializer
    implements
        PrimitiveSerializer<
          HealthAdminChecksControllerCheckSecurity200Response
        > {
  @override
  final Iterable<Type> types = const [
    HealthAdminChecksControllerCheckSecurity200Response,
    _$HealthAdminChecksControllerCheckSecurity200Response,
  ];

  @override
  final String wireName =
      r'HealthAdminChecksControllerCheckSecurity200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HealthAdminChecksControllerCheckSecurity200Response object, {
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
      specifiedType: const FullType(ApiDtoErrorsSecurityCheckResponseDto),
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
    HealthAdminChecksControllerCheckSecurity200Response object, {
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
    required HealthAdminChecksControllerCheckSecurity200ResponseBuilder result,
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
                      ApiDtoErrorsSecurityCheckResponseDto,
                    ),
                  )
                  as ApiDtoErrorsSecurityCheckResponseDto;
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
  HealthAdminChecksControllerCheckSecurity200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HealthAdminChecksControllerCheckSecurity200ResponseBuilder();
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
