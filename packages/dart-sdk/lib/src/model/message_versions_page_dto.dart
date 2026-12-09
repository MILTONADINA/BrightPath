//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/message_version_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'message_versions_page_dto.g.dart';

/// MessageVersionsPageDto
///
/// Properties:
/// * [items]
/// * [nextBeforeVersion] - Pass as before_version to fetch the next, older page
@BuiltValue()
abstract class MessageVersionsPageDto
    implements Built<MessageVersionsPageDto, MessageVersionsPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<MessageVersionDto> get items;

  /// Pass as before_version to fetch the next, older page
  @BuiltValueField(wireName: r'next_before_version')
  num? get nextBeforeVersion;

  MessageVersionsPageDto._();

  factory MessageVersionsPageDto([
    void updates(MessageVersionsPageDtoBuilder b),
  ]) = _$MessageVersionsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MessageVersionsPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MessageVersionsPageDto> get serializer =>
      _$MessageVersionsPageDtoSerializer();
}

class _$MessageVersionsPageDtoSerializer
    implements PrimitiveSerializer<MessageVersionsPageDto> {
  @override
  final Iterable<Type> types = const [
    MessageVersionsPageDto,
    _$MessageVersionsPageDto,
  ];

  @override
  final String wireName = r'MessageVersionsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MessageVersionsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(MessageVersionDto)]),
    );
    yield r'next_before_version';
    yield object.nextBeforeVersion == null
        ? null
        : serializers.serialize(
            object.nextBeforeVersion,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    MessageVersionsPageDto object, {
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
    required MessageVersionsPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(MessageVersionDto),
                    ]),
                  )
                  as BuiltList<MessageVersionDto>;
          result.items.replace(valueDes);
          break;
        case r'next_before_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.nextBeforeVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MessageVersionsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MessageVersionsPageDtoBuilder();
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
