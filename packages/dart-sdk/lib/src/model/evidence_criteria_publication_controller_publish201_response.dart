//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/published_policy_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'evidence_criteria_publication_controller_publish201_response.g.dart';

/// EvidenceCriteriaPublicationControllerPublish201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class EvidenceCriteriaPublicationControllerPublish201Response
    implements
        Built<EvidenceCriteriaPublicationControllerPublish201Response,
            EvidenceCriteriaPublicationControllerPublish201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  PublishedPolicyVersionDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  EvidenceCriteriaPublicationControllerPublish201Response._();

  factory EvidenceCriteriaPublicationControllerPublish201Response(
      [void updates(
          EvidenceCriteriaPublicationControllerPublish201ResponseBuilder
              b)]) = _$EvidenceCriteriaPublicationControllerPublish201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          EvidenceCriteriaPublicationControllerPublish201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EvidenceCriteriaPublicationControllerPublish201Response>
      get serializer =>
          _$EvidenceCriteriaPublicationControllerPublish201ResponseSerializer();
}

class _$EvidenceCriteriaPublicationControllerPublish201ResponseSerializer
    implements
        PrimitiveSerializer<
            EvidenceCriteriaPublicationControllerPublish201Response> {
  @override
  final Iterable<Type> types = const [
    EvidenceCriteriaPublicationControllerPublish201Response,
    _$EvidenceCriteriaPublicationControllerPublish201Response
  ];

  @override
  final String wireName =
      r'EvidenceCriteriaPublicationControllerPublish201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EvidenceCriteriaPublicationControllerPublish201Response object, {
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
      specifiedType: const FullType(PublishedPolicyVersionDto),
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
    EvidenceCriteriaPublicationControllerPublish201Response object, {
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
    required EvidenceCriteriaPublicationControllerPublish201ResponseBuilder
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
            specifiedType: const FullType(PublishedPolicyVersionDto),
          ) as PublishedPolicyVersionDto;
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
  EvidenceCriteriaPublicationControllerPublish201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        EvidenceCriteriaPublicationControllerPublish201ResponseBuilder();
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
