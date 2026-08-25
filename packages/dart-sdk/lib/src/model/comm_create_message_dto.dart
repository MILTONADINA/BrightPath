//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_create_message_dto.g.dart';

/// CommCreateMessageDto
///
/// Properties:
/// * [recipientId] - Single recipient user ID
/// * [recipients] - Atomic recipient set
/// * [subject] - Message subject
/// * [body] - Message body text
@BuiltValue()
abstract class CommCreateMessageDto
    implements Built<CommCreateMessageDto, CommCreateMessageDtoBuilder> {
  /// Single recipient user ID
  @BuiltValueField(wireName: r'recipient_id')
  String? get recipientId;

  /// Atomic recipient set
  @BuiltValueField(wireName: r'recipients')
  BuiltList<String>? get recipients;

  /// Message subject
  @BuiltValueField(wireName: r'subject')
  String get subject;

  /// Message body text
  @BuiltValueField(wireName: r'body')
  String get body;

  CommCreateMessageDto._();

  factory CommCreateMessageDto([void updates(CommCreateMessageDtoBuilder b)]) =
      _$CommCreateMessageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommCreateMessageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommCreateMessageDto> get serializer =>
      _$CommCreateMessageDtoSerializer();
}

class _$CommCreateMessageDtoSerializer
    implements PrimitiveSerializer<CommCreateMessageDto> {
  @override
  final Iterable<Type> types = const [
    CommCreateMessageDto,
    _$CommCreateMessageDto,
  ];

  @override
  final String wireName = r'CommCreateMessageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommCreateMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.recipientId != null) {
      yield r'recipient_id';
      yield serializers.serialize(
        object.recipientId,
        specifiedType: const FullType(String),
      );
    }
    if (object.recipients != null) {
      yield r'recipients';
      yield serializers.serialize(
        object.recipients,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    yield r'subject';
    yield serializers.serialize(
      object.subject,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommCreateMessageDto object, {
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
    required CommCreateMessageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientId = valueDes;
          break;
        case r'recipients':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.recipients.replace(valueDes);
          break;
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subject = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommCreateMessageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommCreateMessageDtoBuilder();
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
