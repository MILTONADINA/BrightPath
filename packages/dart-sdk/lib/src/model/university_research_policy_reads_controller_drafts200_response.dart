//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/research_policy_draft_list_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_policy_reads_controller_drafts200_response.g.dart';

/// UniversityResearchPolicyReadsControllerDrafts200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityResearchPolicyReadsControllerDrafts200Response
    implements
        Built<UniversityResearchPolicyReadsControllerDrafts200Response,
            UniversityResearchPolicyReadsControllerDrafts200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ResearchPolicyDraftListView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityResearchPolicyReadsControllerDrafts200Response._();

  factory UniversityResearchPolicyReadsControllerDrafts200Response(
      [void updates(
          UniversityResearchPolicyReadsControllerDrafts200ResponseBuilder
              b)]) = _$UniversityResearchPolicyReadsControllerDrafts200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          UniversityResearchPolicyReadsControllerDrafts200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchPolicyReadsControllerDrafts200Response>
      get serializer =>
          _$UniversityResearchPolicyReadsControllerDrafts200ResponseSerializer();
}

class _$UniversityResearchPolicyReadsControllerDrafts200ResponseSerializer
    implements
        PrimitiveSerializer<
            UniversityResearchPolicyReadsControllerDrafts200Response> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchPolicyReadsControllerDrafts200Response,
    _$UniversityResearchPolicyReadsControllerDrafts200Response
  ];

  @override
  final String wireName =
      r'UniversityResearchPolicyReadsControllerDrafts200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchPolicyReadsControllerDrafts200Response object, {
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
      specifiedType: const FullType(ResearchPolicyDraftListView),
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
    UniversityResearchPolicyReadsControllerDrafts200Response object, {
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
    required UniversityResearchPolicyReadsControllerDrafts200ResponseBuilder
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
            specifiedType: const FullType(ResearchPolicyDraftListView),
          ) as ResearchPolicyDraftListView;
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
  UniversityResearchPolicyReadsControllerDrafts200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityResearchPolicyReadsControllerDrafts200ResponseBuilder();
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
