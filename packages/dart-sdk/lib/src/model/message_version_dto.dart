//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'message_version_dto.g.dart';

/// MessageVersionDto
///
/// Properties:
/// * [id]
/// * [versionNo]
/// * [kind]
/// * [contentSanitized] - Sanitized content as it was before the change
/// * [sanitizerVersion]
/// * [actorId]
/// * [createdAt]
@BuiltValue()
abstract class MessageVersionDto
    implements Built<MessageVersionDto, MessageVersionDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'kind')
  MessageVersionDtoKindEnum get kind;
  // enum kindEnum {  edited,  retracted,  };

  /// Sanitized content as it was before the change
  @BuiltValueField(wireName: r'content_sanitized')
  String get contentSanitized;

  @BuiltValueField(wireName: r'sanitizer_version')
  num get sanitizerVersion;

  @BuiltValueField(wireName: r'actor_id')
  String get actorId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  MessageVersionDto._();

  factory MessageVersionDto([void updates(MessageVersionDtoBuilder b)]) =
      _$MessageVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MessageVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MessageVersionDto> get serializer =>
      _$MessageVersionDtoSerializer();
}

class _$MessageVersionDtoSerializer
    implements PrimitiveSerializer<MessageVersionDto> {
  @override
  final Iterable<Type> types = const [MessageVersionDto, _$MessageVersionDto];

  @override
  final String wireName = r'MessageVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MessageVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(MessageVersionDtoKindEnum),
    );
    yield r'content_sanitized';
    yield serializers.serialize(
      object.contentSanitized,
      specifiedType: const FullType(String),
    );
    yield r'sanitizer_version';
    yield serializers.serialize(
      object.sanitizerVersion,
      specifiedType: const FullType(num),
    );
    yield r'actor_id';
    yield serializers.serialize(
      object.actorId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MessageVersionDto object, {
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
    required MessageVersionDtoBuilder result,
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
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(MessageVersionDtoKindEnum),
                  )
                  as MessageVersionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'content_sanitized':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentSanitized = valueDes;
          break;
        case r'sanitizer_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sanitizerVersion = valueDes;
          break;
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MessageVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MessageVersionDtoBuilder();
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

class MessageVersionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'edited')
  static const MessageVersionDtoKindEnum edited =
      _$messageVersionDtoKindEnum_edited;
  @BuiltValueEnumConst(wireName: r'retracted')
  static const MessageVersionDtoKindEnum retracted =
      _$messageVersionDtoKindEnum_retracted;

  static Serializer<MessageVersionDtoKindEnum> get serializer =>
      _$messageVersionDtoKindEnumSerializer;

  const MessageVersionDtoKindEnum._(String name) : super(name);

  static BuiltSet<MessageVersionDtoKindEnum> get values =>
      _$messageVersionDtoKindEnumValues;
  static MessageVersionDtoKindEnum valueOf(String name) =>
      _$messageVersionDtoKindEnumValueOf(name);
}
