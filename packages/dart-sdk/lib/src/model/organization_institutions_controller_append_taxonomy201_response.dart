//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/institution_model_taxonomy_version_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'organization_institutions_controller_append_taxonomy201_response.g.dart';

/// OrganizationInstitutionsControllerAppendTaxonomy201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class OrganizationInstitutionsControllerAppendTaxonomy201Response
    implements
        Built<
          OrganizationInstitutionsControllerAppendTaxonomy201Response,
          OrganizationInstitutionsControllerAppendTaxonomy201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  InstitutionModelTaxonomyVersionResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  OrganizationInstitutionsControllerAppendTaxonomy201Response._();

  factory OrganizationInstitutionsControllerAppendTaxonomy201Response([
    void updates(
      OrganizationInstitutionsControllerAppendTaxonomy201ResponseBuilder b,
    ),
  ]) = _$OrganizationInstitutionsControllerAppendTaxonomy201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    OrganizationInstitutionsControllerAppendTaxonomy201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OrganizationInstitutionsControllerAppendTaxonomy201Response>
  get serializer =>
      _$OrganizationInstitutionsControllerAppendTaxonomy201ResponseSerializer();
}

class _$OrganizationInstitutionsControllerAppendTaxonomy201ResponseSerializer
    implements
        PrimitiveSerializer<
          OrganizationInstitutionsControllerAppendTaxonomy201Response
        > {
  @override
  final Iterable<Type> types = const [
    OrganizationInstitutionsControllerAppendTaxonomy201Response,
    _$OrganizationInstitutionsControllerAppendTaxonomy201Response,
  ];

  @override
  final String wireName =
      r'OrganizationInstitutionsControllerAppendTaxonomy201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OrganizationInstitutionsControllerAppendTaxonomy201Response object, {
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
      specifiedType: const FullType(InstitutionModelTaxonomyVersionResponseDto),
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
    OrganizationInstitutionsControllerAppendTaxonomy201Response object, {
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
    required OrganizationInstitutionsControllerAppendTaxonomy201ResponseBuilder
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
                    specifiedType: const FullType(
                      InstitutionModelTaxonomyVersionResponseDto,
                    ),
                  )
                  as InstitutionModelTaxonomyVersionResponseDto;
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
  OrganizationInstitutionsControllerAppendTaxonomy201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        OrganizationInstitutionsControllerAppendTaxonomy201ResponseBuilder();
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
