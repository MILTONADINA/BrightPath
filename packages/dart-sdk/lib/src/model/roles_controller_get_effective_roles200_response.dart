//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/api_dto_errors_role_context_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'roles_controller_get_effective_roles200_response.g.dart';

/// RolesControllerGetEffectiveRoles200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class RolesControllerGetEffectiveRoles200Response
    implements
        Built<
          RolesControllerGetEffectiveRoles200Response,
          RolesControllerGetEffectiveRoles200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<ApiDtoErrorsRoleContextResponseDto> get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  RolesControllerGetEffectiveRoles200Response._();

  factory RolesControllerGetEffectiveRoles200Response([
    void updates(RolesControllerGetEffectiveRoles200ResponseBuilder b),
  ]) = _$RolesControllerGetEffectiveRoles200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RolesControllerGetEffectiveRoles200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RolesControllerGetEffectiveRoles200Response>
  get serializer => _$RolesControllerGetEffectiveRoles200ResponseSerializer();
}

class _$RolesControllerGetEffectiveRoles200ResponseSerializer
    implements
        PrimitiveSerializer<RolesControllerGetEffectiveRoles200Response> {
  @override
  final Iterable<Type> types = const [
    RolesControllerGetEffectiveRoles200Response,
    _$RolesControllerGetEffectiveRoles200Response,
  ];

  @override
  final String wireName = r'RolesControllerGetEffectiveRoles200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RolesControllerGetEffectiveRoles200Response object, {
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
      specifiedType: const FullType(BuiltList, [
        FullType(ApiDtoErrorsRoleContextResponseDto),
      ]),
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
    RolesControllerGetEffectiveRoles200Response object, {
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
    required RolesControllerGetEffectiveRoles200ResponseBuilder result,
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
                    specifiedType: const FullType(BuiltList, [
                      FullType(ApiDtoErrorsRoleContextResponseDto),
                    ]),
                  )
                  as BuiltList<ApiDtoErrorsRoleContextResponseDto>;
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
  RolesControllerGetEffectiveRoles200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RolesControllerGetEffectiveRoles200ResponseBuilder();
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
