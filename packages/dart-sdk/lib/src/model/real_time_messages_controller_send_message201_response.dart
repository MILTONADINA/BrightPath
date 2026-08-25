//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/message_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'real_time_messages_controller_send_message201_response.g.dart';

/// RealTimeMessagesControllerSendMessage201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class RealTimeMessagesControllerSendMessage201Response
    implements
        Built<
          RealTimeMessagesControllerSendMessage201Response,
          RealTimeMessagesControllerSendMessage201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  MessageResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  RealTimeMessagesControllerSendMessage201Response._();

  factory RealTimeMessagesControllerSendMessage201Response([
    void updates(RealTimeMessagesControllerSendMessage201ResponseBuilder b),
  ]) = _$RealTimeMessagesControllerSendMessage201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RealTimeMessagesControllerSendMessage201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RealTimeMessagesControllerSendMessage201Response>
  get serializer =>
      _$RealTimeMessagesControllerSendMessage201ResponseSerializer();
}

class _$RealTimeMessagesControllerSendMessage201ResponseSerializer
    implements
        PrimitiveSerializer<RealTimeMessagesControllerSendMessage201Response> {
  @override
  final Iterable<Type> types = const [
    RealTimeMessagesControllerSendMessage201Response,
    _$RealTimeMessagesControllerSendMessage201Response,
  ];

  @override
  final String wireName = r'RealTimeMessagesControllerSendMessage201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RealTimeMessagesControllerSendMessage201Response object, {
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
      specifiedType: const FullType(MessageResponseDto),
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
    RealTimeMessagesControllerSendMessage201Response object, {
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
    required RealTimeMessagesControllerSendMessage201ResponseBuilder result,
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
                    specifiedType: const FullType(MessageResponseDto),
                  )
                  as MessageResponseDto;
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
  RealTimeMessagesControllerSendMessage201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RealTimeMessagesControllerSendMessage201ResponseBuilder();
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
