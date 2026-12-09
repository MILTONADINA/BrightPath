//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/alumni_profile_consent_external_link_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_self_profile_controller_put_external_link200_response.g.dart';

/// AlumniSelfProfileControllerPutExternalLink200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AlumniSelfProfileControllerPutExternalLink200Response
    implements
        Built<
          AlumniSelfProfileControllerPutExternalLink200Response,
          AlumniSelfProfileControllerPutExternalLink200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AlumniProfileConsentExternalLinkVersionDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AlumniSelfProfileControllerPutExternalLink200Response._();

  factory AlumniSelfProfileControllerPutExternalLink200Response([
    void updates(
      AlumniSelfProfileControllerPutExternalLink200ResponseBuilder b,
    ),
  ]) = _$AlumniSelfProfileControllerPutExternalLink200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniSelfProfileControllerPutExternalLink200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniSelfProfileControllerPutExternalLink200Response>
  get serializer =>
      _$AlumniSelfProfileControllerPutExternalLink200ResponseSerializer();
}

class _$AlumniSelfProfileControllerPutExternalLink200ResponseSerializer
    implements
        PrimitiveSerializer<
          AlumniSelfProfileControllerPutExternalLink200Response
        > {
  @override
  final Iterable<Type> types = const [
    AlumniSelfProfileControllerPutExternalLink200Response,
    _$AlumniSelfProfileControllerPutExternalLink200Response,
  ];

  @override
  final String wireName =
      r'AlumniSelfProfileControllerPutExternalLink200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniSelfProfileControllerPutExternalLink200Response object, {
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
      specifiedType: const FullType(AlumniProfileConsentExternalLinkVersionDto),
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
    AlumniSelfProfileControllerPutExternalLink200Response object, {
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
    required AlumniSelfProfileControllerPutExternalLink200ResponseBuilder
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
                      AlumniProfileConsentExternalLinkVersionDto,
                    ),
                  )
                  as AlumniProfileConsentExternalLinkVersionDto;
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
  AlumniSelfProfileControllerPutExternalLink200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AlumniSelfProfileControllerPutExternalLink200ResponseBuilder();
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
