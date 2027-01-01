//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/institution_model_taxonomy_draft_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'organization_institution_taxonomy_drafts_controller_draft_taxonomy201_response.g.dart';

/// OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201Response
    implements
        Built<
            OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201Response,
            OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  InstitutionModelTaxonomyDraftResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201Response._();

  factory OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201Response(
          [void updates(
              OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201ResponseBuilder
                  b)]) =
      _$OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201ResponseBuilder
              b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
          OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201Response>
      get serializer =>
          _$OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201ResponseSerializer();
}

class _$OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201ResponseSerializer
    implements
        PrimitiveSerializer<
            OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201Response> {
  @override
  final Iterable<Type> types = const [
    OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201Response,
    _$OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201Response
  ];

  @override
  final String wireName =
      r'OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201Response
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
      specifiedType: const FullType(InstitutionModelTaxonomyDraftResponseDto),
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
    OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201Response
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
    required OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201ResponseBuilder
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
            specifiedType:
                const FullType(InstitutionModelTaxonomyDraftResponseDto),
          ) as InstitutionModelTaxonomyDraftResponseDto;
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
  OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201Response
      deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        OrganizationInstitutionTaxonomyDraftsControllerDraftTaxonomy201ResponseBuilder();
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
