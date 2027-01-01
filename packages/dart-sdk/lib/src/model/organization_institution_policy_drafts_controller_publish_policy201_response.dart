//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/institution_model_published_policy_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'organization_institution_policy_drafts_controller_publish_policy201_response.g.dart';

/// OrganizationInstitutionPolicyDraftsControllerPublishPolicy201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class OrganizationInstitutionPolicyDraftsControllerPublishPolicy201Response
    implements
        Built<
            OrganizationInstitutionPolicyDraftsControllerPublishPolicy201Response,
            OrganizationInstitutionPolicyDraftsControllerPublishPolicy201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  InstitutionModelPublishedPolicyDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  OrganizationInstitutionPolicyDraftsControllerPublishPolicy201Response._();

  factory OrganizationInstitutionPolicyDraftsControllerPublishPolicy201Response(
          [void updates(
              OrganizationInstitutionPolicyDraftsControllerPublishPolicy201ResponseBuilder
                  b)]) =
      _$OrganizationInstitutionPolicyDraftsControllerPublishPolicy201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          OrganizationInstitutionPolicyDraftsControllerPublishPolicy201ResponseBuilder
              b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
          OrganizationInstitutionPolicyDraftsControllerPublishPolicy201Response>
      get serializer =>
          _$OrganizationInstitutionPolicyDraftsControllerPublishPolicy201ResponseSerializer();
}

class _$OrganizationInstitutionPolicyDraftsControllerPublishPolicy201ResponseSerializer
    implements
        PrimitiveSerializer<
            OrganizationInstitutionPolicyDraftsControllerPublishPolicy201Response> {
  @override
  final Iterable<Type> types = const [
    OrganizationInstitutionPolicyDraftsControllerPublishPolicy201Response,
    _$OrganizationInstitutionPolicyDraftsControllerPublishPolicy201Response
  ];

  @override
  final String wireName =
      r'OrganizationInstitutionPolicyDraftsControllerPublishPolicy201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OrganizationInstitutionPolicyDraftsControllerPublishPolicy201Response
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
      specifiedType: const FullType(InstitutionModelPublishedPolicyDto),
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
    OrganizationInstitutionPolicyDraftsControllerPublishPolicy201Response
        object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required OrganizationInstitutionPolicyDraftsControllerPublishPolicy201ResponseBuilder
        result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(InstitutionModelPublishedPolicyDto),
          ) as InstitutionModelPublishedPolicyDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BrightPathResponseMeta),
          ) as BrightPathResponseMeta;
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
  OrganizationInstitutionPolicyDraftsControllerPublishPolicy201Response
      deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        OrganizationInstitutionPolicyDraftsControllerPublishPolicy201ResponseBuilder();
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
