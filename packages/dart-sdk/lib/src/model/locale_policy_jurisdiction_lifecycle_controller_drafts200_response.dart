//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/locale_policy_jurisdiction_draft_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_jurisdiction_lifecycle_controller_drafts200_response.g.dart';

/// LocalePolicyJurisdictionLifecycleControllerDrafts200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class LocalePolicyJurisdictionLifecycleControllerDrafts200Response
    implements
        Built<LocalePolicyJurisdictionLifecycleControllerDrafts200Response,
            LocalePolicyJurisdictionLifecycleControllerDrafts200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  LocalePolicyJurisdictionDraftPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  LocalePolicyJurisdictionLifecycleControllerDrafts200Response._();

  factory LocalePolicyJurisdictionLifecycleControllerDrafts200Response(
          [void updates(
              LocalePolicyJurisdictionLifecycleControllerDrafts200ResponseBuilder
                  b)]) =
      _$LocalePolicyJurisdictionLifecycleControllerDrafts200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          LocalePolicyJurisdictionLifecycleControllerDrafts200ResponseBuilder
              b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
          LocalePolicyJurisdictionLifecycleControllerDrafts200Response>
      get serializer =>
          _$LocalePolicyJurisdictionLifecycleControllerDrafts200ResponseSerializer();
}

class _$LocalePolicyJurisdictionLifecycleControllerDrafts200ResponseSerializer
    implements
        PrimitiveSerializer<
            LocalePolicyJurisdictionLifecycleControllerDrafts200Response> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyJurisdictionLifecycleControllerDrafts200Response,
    _$LocalePolicyJurisdictionLifecycleControllerDrafts200Response
  ];

  @override
  final String wireName =
      r'LocalePolicyJurisdictionLifecycleControllerDrafts200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyJurisdictionLifecycleControllerDrafts200Response object, {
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
      specifiedType: const FullType(LocalePolicyJurisdictionDraftPageDto),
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
    LocalePolicyJurisdictionLifecycleControllerDrafts200Response object, {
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
    required LocalePolicyJurisdictionLifecycleControllerDrafts200ResponseBuilder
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
            specifiedType: const FullType(LocalePolicyJurisdictionDraftPageDto),
          ) as LocalePolicyJurisdictionDraftPageDto;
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
  LocalePolicyJurisdictionLifecycleControllerDrafts200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        LocalePolicyJurisdictionLifecycleControllerDrafts200ResponseBuilder();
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
