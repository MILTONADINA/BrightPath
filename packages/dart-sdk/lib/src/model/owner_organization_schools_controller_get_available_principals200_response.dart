//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/available_principal_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_organization_schools_controller_get_available_principals200_response.g.dart';

/// OwnerOrganizationSchoolsControllerGetAvailablePrincipals200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class OwnerOrganizationSchoolsControllerGetAvailablePrincipals200Response
    implements
        Built<
          OwnerOrganizationSchoolsControllerGetAvailablePrincipals200Response,
          OwnerOrganizationSchoolsControllerGetAvailablePrincipals200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<AvailablePrincipalResponseDto> get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  OwnerOrganizationSchoolsControllerGetAvailablePrincipals200Response._();

  factory OwnerOrganizationSchoolsControllerGetAvailablePrincipals200Response([
    void updates(
      OwnerOrganizationSchoolsControllerGetAvailablePrincipals200ResponseBuilder
      b,
    ),
  ]) = _$OwnerOrganizationSchoolsControllerGetAvailablePrincipals200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    OwnerOrganizationSchoolsControllerGetAvailablePrincipals200ResponseBuilder
    b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    OwnerOrganizationSchoolsControllerGetAvailablePrincipals200Response
  >
  get serializer =>
      _$OwnerOrganizationSchoolsControllerGetAvailablePrincipals200ResponseSerializer();
}

class _$OwnerOrganizationSchoolsControllerGetAvailablePrincipals200ResponseSerializer
    implements
        PrimitiveSerializer<
          OwnerOrganizationSchoolsControllerGetAvailablePrincipals200Response
        > {
  @override
  final Iterable<Type> types = const [
    OwnerOrganizationSchoolsControllerGetAvailablePrincipals200Response,
    _$OwnerOrganizationSchoolsControllerGetAvailablePrincipals200Response,
  ];

  @override
  final String wireName =
      r'OwnerOrganizationSchoolsControllerGetAvailablePrincipals200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerOrganizationSchoolsControllerGetAvailablePrincipals200Response
    object, {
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
        FullType(AvailablePrincipalResponseDto),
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
    OwnerOrganizationSchoolsControllerGetAvailablePrincipals200Response
    object, {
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
    required OwnerOrganizationSchoolsControllerGetAvailablePrincipals200ResponseBuilder
    result,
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
                      FullType(AvailablePrincipalResponseDto),
                    ]),
                  )
                  as BuiltList<AvailablePrincipalResponseDto>;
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
  OwnerOrganizationSchoolsControllerGetAvailablePrincipals200Response
  deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        OwnerOrganizationSchoolsControllerGetAvailablePrincipals200ResponseBuilder();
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
