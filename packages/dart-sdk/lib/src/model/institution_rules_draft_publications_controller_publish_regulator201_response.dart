//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/institution_rules_draft_outcome_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_draft_publications_controller_publish_regulator201_response.g.dart';

/// InstitutionRulesDraftPublicationsControllerPublishRegulator201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class InstitutionRulesDraftPublicationsControllerPublishRegulator201Response
    implements
        Built<
            InstitutionRulesDraftPublicationsControllerPublishRegulator201Response,
            InstitutionRulesDraftPublicationsControllerPublishRegulator201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  InstitutionRulesDraftOutcomeDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  InstitutionRulesDraftPublicationsControllerPublishRegulator201Response._();

  factory InstitutionRulesDraftPublicationsControllerPublishRegulator201Response(
          [void updates(
              InstitutionRulesDraftPublicationsControllerPublishRegulator201ResponseBuilder
                  b)]) =
      _$InstitutionRulesDraftPublicationsControllerPublishRegulator201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          InstitutionRulesDraftPublicationsControllerPublishRegulator201ResponseBuilder
              b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
          InstitutionRulesDraftPublicationsControllerPublishRegulator201Response>
      get serializer =>
          _$InstitutionRulesDraftPublicationsControllerPublishRegulator201ResponseSerializer();
}

class _$InstitutionRulesDraftPublicationsControllerPublishRegulator201ResponseSerializer
    implements
        PrimitiveSerializer<
            InstitutionRulesDraftPublicationsControllerPublishRegulator201Response> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesDraftPublicationsControllerPublishRegulator201Response,
    _$InstitutionRulesDraftPublicationsControllerPublishRegulator201Response
  ];

  @override
  final String wireName =
      r'InstitutionRulesDraftPublicationsControllerPublishRegulator201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesDraftPublicationsControllerPublishRegulator201Response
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
      specifiedType: const FullType(InstitutionRulesDraftOutcomeDto),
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
    InstitutionRulesDraftPublicationsControllerPublishRegulator201Response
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
    required InstitutionRulesDraftPublicationsControllerPublishRegulator201ResponseBuilder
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
            specifiedType: const FullType(InstitutionRulesDraftOutcomeDto),
          ) as InstitutionRulesDraftOutcomeDto;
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
  InstitutionRulesDraftPublicationsControllerPublishRegulator201Response
      deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        InstitutionRulesDraftPublicationsControllerPublishRegulator201ResponseBuilder();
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
