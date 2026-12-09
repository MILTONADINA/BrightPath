//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/api_dto_errors_rls_check_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'health_admin_controller_check_rls_policies200_response.g.dart';

/// HealthAdminControllerCheckRlsPolicies200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class HealthAdminControllerCheckRlsPolicies200Response
    implements
        Built<
          HealthAdminControllerCheckRlsPolicies200Response,
          HealthAdminControllerCheckRlsPolicies200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ApiDtoErrorsRlsCheckResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  HealthAdminControllerCheckRlsPolicies200Response._();

  factory HealthAdminControllerCheckRlsPolicies200Response([
    void updates(HealthAdminControllerCheckRlsPolicies200ResponseBuilder b),
  ]) = _$HealthAdminControllerCheckRlsPolicies200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    HealthAdminControllerCheckRlsPolicies200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HealthAdminControllerCheckRlsPolicies200Response>
  get serializer =>
      _$HealthAdminControllerCheckRlsPolicies200ResponseSerializer();
}

class _$HealthAdminControllerCheckRlsPolicies200ResponseSerializer
    implements
        PrimitiveSerializer<HealthAdminControllerCheckRlsPolicies200Response> {
  @override
  final Iterable<Type> types = const [
    HealthAdminControllerCheckRlsPolicies200Response,
    _$HealthAdminControllerCheckRlsPolicies200Response,
  ];

  @override
  final String wireName = r'HealthAdminControllerCheckRlsPolicies200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HealthAdminControllerCheckRlsPolicies200Response object, {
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
      specifiedType: const FullType(ApiDtoErrorsRlsCheckResponseDto),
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
    HealthAdminControllerCheckRlsPolicies200Response object, {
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
    required HealthAdminControllerCheckRlsPolicies200ResponseBuilder result,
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
                      ApiDtoErrorsRlsCheckResponseDto,
                    ),
                  )
                  as ApiDtoErrorsRlsCheckResponseDto;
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
  HealthAdminControllerCheckRlsPolicies200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HealthAdminControllerCheckRlsPolicies200ResponseBuilder();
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
