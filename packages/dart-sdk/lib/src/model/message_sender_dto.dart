//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'message_sender_dto.g.dart';

/// MessageSenderDto
///
/// Properties:
/// * [id] - User ID of the sender
/// * [displayName] - Display name of the sender
@BuiltValue()
abstract class MessageSenderDto
    implements Built<MessageSenderDto, MessageSenderDtoBuilder> {
  /// User ID of the sender
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Display name of the sender
  @BuiltValueField(wireName: r'displayName')
  String? get displayName;

  MessageSenderDto._();

  factory MessageSenderDto([void updates(MessageSenderDtoBuilder b)]) =
      _$MessageSenderDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MessageSenderDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MessageSenderDto> get serializer =>
      _$MessageSenderDtoSerializer();
}

class _$MessageSenderDtoSerializer
    implements PrimitiveSerializer<MessageSenderDto> {
  @override
  final Iterable<Type> types = const [MessageSenderDto, _$MessageSenderDto];

  @override
  final String wireName = r'MessageSenderDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MessageSenderDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    if (object.displayName != null) {
      yield r'displayName';
      yield serializers.serialize(
        object.displayName,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    MessageSenderDto object, {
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
    required MessageSenderDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'displayName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.displayName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MessageSenderDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MessageSenderDtoBuilder();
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
