//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'messages_conversations_controller_mark_as_read200_response.g.dart';

/// MessagesConversationsControllerMarkAsRead200Response
///
/// Properties:
/// * [success]
/// * [readAt]
@BuiltValue()
abstract class MessagesConversationsControllerMarkAsRead200Response
    implements
        Built<
          MessagesConversationsControllerMarkAsRead200Response,
          MessagesConversationsControllerMarkAsRead200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool? get success;

  @BuiltValueField(wireName: r'readAt')
  DateTime? get readAt;

  MessagesConversationsControllerMarkAsRead200Response._();

  factory MessagesConversationsControllerMarkAsRead200Response([
    void updates(MessagesConversationsControllerMarkAsRead200ResponseBuilder b),
  ]) = _$MessagesConversationsControllerMarkAsRead200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    MessagesConversationsControllerMarkAsRead200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MessagesConversationsControllerMarkAsRead200Response>
  get serializer =>
      _$MessagesConversationsControllerMarkAsRead200ResponseSerializer();
}

class _$MessagesConversationsControllerMarkAsRead200ResponseSerializer
    implements
        PrimitiveSerializer<
          MessagesConversationsControllerMarkAsRead200Response
        > {
  @override
  final Iterable<Type> types = const [
    MessagesConversationsControllerMarkAsRead200Response,
    _$MessagesConversationsControllerMarkAsRead200Response,
  ];

  @override
  final String wireName =
      r'MessagesConversationsControllerMarkAsRead200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MessagesConversationsControllerMarkAsRead200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.success != null) {
      yield r'success';
      yield serializers.serialize(
        object.success,
        specifiedType: const FullType(bool),
      );
    }
    if (object.readAt != null) {
      yield r'readAt';
      yield serializers.serialize(
        object.readAt,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    MessagesConversationsControllerMarkAsRead200Response object, {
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
    required MessagesConversationsControllerMarkAsRead200ResponseBuilder result,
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
        case r'readAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.readAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MessagesConversationsControllerMarkAsRead200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        MessagesConversationsControllerMarkAsRead200ResponseBuilder();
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
