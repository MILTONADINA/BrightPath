//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/communication_operational_permission_response_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'communication_config_controller_allowed_recipients200_response.g.dart';

/// CommunicationConfigControllerAllowedRecipients200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class CommunicationConfigControllerAllowedRecipients200Response
    implements
        Built<
          CommunicationConfigControllerAllowedRecipients200Response,
          CommunicationConfigControllerAllowedRecipients200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<CommunicationOperationalPermissionResponseDto> get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  CommunicationConfigControllerAllowedRecipients200Response._();

  factory CommunicationConfigControllerAllowedRecipients200Response([
    void updates(
      CommunicationConfigControllerAllowedRecipients200ResponseBuilder b,
    ),
  ]) = _$CommunicationConfigControllerAllowedRecipients200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    CommunicationConfigControllerAllowedRecipients200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommunicationConfigControllerAllowedRecipients200Response>
  get serializer =>
      _$CommunicationConfigControllerAllowedRecipients200ResponseSerializer();
}

class _$CommunicationConfigControllerAllowedRecipients200ResponseSerializer
    implements
        PrimitiveSerializer<
          CommunicationConfigControllerAllowedRecipients200Response
        > {
  @override
  final Iterable<Type> types = const [
    CommunicationConfigControllerAllowedRecipients200Response,
    _$CommunicationConfigControllerAllowedRecipients200Response,
  ];

  @override
  final String wireName =
      r'CommunicationConfigControllerAllowedRecipients200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommunicationConfigControllerAllowedRecipients200Response object, {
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
      specifiedType: const FullType(BuiltList, [
        FullType(CommunicationOperationalPermissionResponseDto),
      ]),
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
    CommunicationConfigControllerAllowedRecipients200Response object, {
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
    required CommunicationConfigControllerAllowedRecipients200ResponseBuilder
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
                    specifiedType: const FullType(BuiltList, [
                      FullType(CommunicationOperationalPermissionResponseDto),
                    ]),
                  )
                  as BuiltList<CommunicationOperationalPermissionResponseDto>;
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
  CommunicationConfigControllerAllowedRecipients200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        CommunicationConfigControllerAllowedRecipients200ResponseBuilder();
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
