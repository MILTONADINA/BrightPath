//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/participation_definition_draft_page_view.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_definition_controller_list_drafts200_response.g.dart';

/// ParticipationDefinitionControllerListDrafts200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ParticipationDefinitionControllerListDrafts200Response
    implements
        Built<ParticipationDefinitionControllerListDrafts200Response,
            ParticipationDefinitionControllerListDrafts200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ParticipationDefinitionDraftPageView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ParticipationDefinitionControllerListDrafts200Response._();

  factory ParticipationDefinitionControllerListDrafts200Response(
      [void updates(
          ParticipationDefinitionControllerListDrafts200ResponseBuilder
              b)]) = _$ParticipationDefinitionControllerListDrafts200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          ParticipationDefinitionControllerListDrafts200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationDefinitionControllerListDrafts200Response>
      get serializer =>
          _$ParticipationDefinitionControllerListDrafts200ResponseSerializer();
}

class _$ParticipationDefinitionControllerListDrafts200ResponseSerializer
    implements
        PrimitiveSerializer<
            ParticipationDefinitionControllerListDrafts200Response> {
  @override
  final Iterable<Type> types = const [
    ParticipationDefinitionControllerListDrafts200Response,
    _$ParticipationDefinitionControllerListDrafts200Response
  ];

  @override
  final String wireName =
      r'ParticipationDefinitionControllerListDrafts200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationDefinitionControllerListDrafts200Response object, {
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
      specifiedType: const FullType(ParticipationDefinitionDraftPageView),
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
    ParticipationDefinitionControllerListDrafts200Response object, {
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
    required ParticipationDefinitionControllerListDrafts200ResponseBuilder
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
            specifiedType: const FullType(ParticipationDefinitionDraftPageView),
          ) as ParticipationDefinitionDraftPageView;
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
  ParticipationDefinitionControllerListDrafts200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        ParticipationDefinitionControllerListDrafts200ResponseBuilder();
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
