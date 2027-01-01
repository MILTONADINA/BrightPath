//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/recipient_guardian_candidate_list_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recipient_link_candidates_controller_guardians200_response.g.dart';

/// RecipientLinkCandidatesControllerGuardians200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class RecipientLinkCandidatesControllerGuardians200Response
    implements
        Built<RecipientLinkCandidatesControllerGuardians200Response,
            RecipientLinkCandidatesControllerGuardians200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  RecipientGuardianCandidateListDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  RecipientLinkCandidatesControllerGuardians200Response._();

  factory RecipientLinkCandidatesControllerGuardians200Response(
      [void updates(
          RecipientLinkCandidatesControllerGuardians200ResponseBuilder
              b)]) = _$RecipientLinkCandidatesControllerGuardians200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          RecipientLinkCandidatesControllerGuardians200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecipientLinkCandidatesControllerGuardians200Response>
      get serializer =>
          _$RecipientLinkCandidatesControllerGuardians200ResponseSerializer();
}

class _$RecipientLinkCandidatesControllerGuardians200ResponseSerializer
    implements
        PrimitiveSerializer<
            RecipientLinkCandidatesControllerGuardians200Response> {
  @override
  final Iterable<Type> types = const [
    RecipientLinkCandidatesControllerGuardians200Response,
    _$RecipientLinkCandidatesControllerGuardians200Response
  ];

  @override
  final String wireName =
      r'RecipientLinkCandidatesControllerGuardians200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecipientLinkCandidatesControllerGuardians200Response object, {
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
      specifiedType: const FullType(RecipientGuardianCandidateListDto),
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
    RecipientLinkCandidatesControllerGuardians200Response object, {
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
    required RecipientLinkCandidatesControllerGuardians200ResponseBuilder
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
            specifiedType: const FullType(RecipientGuardianCandidateListDto),
          ) as RecipientGuardianCandidateListDto;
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
  RecipientLinkCandidatesControllerGuardians200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        RecipientLinkCandidatesControllerGuardians200ResponseBuilder();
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
