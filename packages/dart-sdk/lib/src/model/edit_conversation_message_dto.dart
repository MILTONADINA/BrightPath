//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'edit_conversation_message_dto.g.dart';

/// EditConversationMessageDto
///
/// Properties:
/// * [content]
@BuiltValue()
abstract class EditConversationMessageDto
    implements
        Built<EditConversationMessageDto, EditConversationMessageDtoBuilder> {
  @BuiltValueField(wireName: r'content')
  String get content;

  EditConversationMessageDto._();

  factory EditConversationMessageDto([
    void updates(EditConversationMessageDtoBuilder b),
  ]) = _$EditConversationMessageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EditConversationMessageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EditConversationMessageDto> get serializer =>
      _$EditConversationMessageDtoSerializer();
}

class _$EditConversationMessageDtoSerializer
    implements PrimitiveSerializer<EditConversationMessageDto> {
  @override
  final Iterable<Type> types = const [
    EditConversationMessageDto,
    _$EditConversationMessageDto,
  ];

  @override
  final String wireName = r'EditConversationMessageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EditConversationMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EditConversationMessageDto object, {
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
    required EditConversationMessageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'content':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.content = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EditConversationMessageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EditConversationMessageDtoBuilder();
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
