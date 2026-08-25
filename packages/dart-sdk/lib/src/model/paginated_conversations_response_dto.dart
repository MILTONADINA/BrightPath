//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/conversation_response_dto.dart';
import 'package:brightpath_api/src/model/conversation_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'paginated_conversations_response_dto.g.dart';

/// PaginatedConversationsResponseDto
///
/// Properties:
/// * [data] - Conversation rows in this page
/// * [meta] - Authoritative pagination metadata
@BuiltValue()
abstract class PaginatedConversationsResponseDto
    implements
        Built<
          PaginatedConversationsResponseDto,
          PaginatedConversationsResponseDtoBuilder
        > {
  /// Conversation rows in this page
  @BuiltValueField(wireName: r'data')
  BuiltList<ConversationResponseDto> get data;

  /// Authoritative pagination metadata
  @BuiltValueField(wireName: r'meta')
  ConversationPageMetaDto get meta;

  PaginatedConversationsResponseDto._();

  factory PaginatedConversationsResponseDto([
    void updates(PaginatedConversationsResponseDtoBuilder b),
  ]) = _$PaginatedConversationsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaginatedConversationsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaginatedConversationsResponseDto> get serializer =>
      _$PaginatedConversationsResponseDtoSerializer();
}

class _$PaginatedConversationsResponseDtoSerializer
    implements PrimitiveSerializer<PaginatedConversationsResponseDto> {
  @override
  final Iterable<Type> types = const [
    PaginatedConversationsResponseDto,
    _$PaginatedConversationsResponseDto,
  ];

  @override
  final String wireName = r'PaginatedConversationsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaginatedConversationsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(ConversationResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(ConversationPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaginatedConversationsResponseDto object, {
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
    required PaginatedConversationsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ConversationResponseDto),
                    ]),
                  )
                  as BuiltList<ConversationResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ConversationPageMetaDto),
                  )
                  as ConversationPageMetaDto;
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
  PaginatedConversationsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaginatedConversationsResponseDtoBuilder();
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
