//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/institution_rules_draft_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_draft_lists_controller_regulator_drafts200_response.g.dart';

/// InstitutionRulesDraftListsControllerRegulatorDrafts200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class InstitutionRulesDraftListsControllerRegulatorDrafts200Response
    implements
        Built<InstitutionRulesDraftListsControllerRegulatorDrafts200Response,
            InstitutionRulesDraftListsControllerRegulatorDrafts200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  InstitutionRulesDraftPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  InstitutionRulesDraftListsControllerRegulatorDrafts200Response._();

  factory InstitutionRulesDraftListsControllerRegulatorDrafts200Response(
          [void updates(
              InstitutionRulesDraftListsControllerRegulatorDrafts200ResponseBuilder
                  b)]) =
      _$InstitutionRulesDraftListsControllerRegulatorDrafts200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          InstitutionRulesDraftListsControllerRegulatorDrafts200ResponseBuilder
              b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
          InstitutionRulesDraftListsControllerRegulatorDrafts200Response>
      get serializer =>
          _$InstitutionRulesDraftListsControllerRegulatorDrafts200ResponseSerializer();
}

class _$InstitutionRulesDraftListsControllerRegulatorDrafts200ResponseSerializer
    implements
        PrimitiveSerializer<
            InstitutionRulesDraftListsControllerRegulatorDrafts200Response> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesDraftListsControllerRegulatorDrafts200Response,
    _$InstitutionRulesDraftListsControllerRegulatorDrafts200Response
  ];

  @override
  final String wireName =
      r'InstitutionRulesDraftListsControllerRegulatorDrafts200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesDraftListsControllerRegulatorDrafts200Response object, {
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
      specifiedType: const FullType(InstitutionRulesDraftPageDto),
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
    InstitutionRulesDraftListsControllerRegulatorDrafts200Response object, {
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
    required InstitutionRulesDraftListsControllerRegulatorDrafts200ResponseBuilder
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
            specifiedType: const FullType(InstitutionRulesDraftPageDto),
          ) as InstitutionRulesDraftPageDto;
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
  InstitutionRulesDraftListsControllerRegulatorDrafts200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        InstitutionRulesDraftListsControllerRegulatorDrafts200ResponseBuilder();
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
