//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/message_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'paginated_messages_response_dto.g.dart';

/// PaginatedMessagesResponseDto
///
/// Properties:
/// * [data] - List of messages
/// * [nextCursor] - Cursor for next page (ID of oldest message returned)
/// * [hasMore] - Whether there are more messages
@BuiltValue()
abstract class PaginatedMessagesResponseDto
    implements
        Built<
          PaginatedMessagesResponseDto,
          PaginatedMessagesResponseDtoBuilder
        > {
  /// List of messages
  @BuiltValueField(wireName: r'data')
  BuiltList<MessageResponseDto> get data;

  /// Cursor for next page (ID of oldest message returned)
  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  /// Whether there are more messages
  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  PaginatedMessagesResponseDto._();

  factory PaginatedMessagesResponseDto([
    void updates(PaginatedMessagesResponseDtoBuilder b),
  ]) = _$PaginatedMessagesResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaginatedMessagesResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaginatedMessagesResponseDto> get serializer =>
      _$PaginatedMessagesResponseDtoSerializer();
}

class _$PaginatedMessagesResponseDtoSerializer
    implements PrimitiveSerializer<PaginatedMessagesResponseDto> {
  @override
  final Iterable<Type> types = const [
    PaginatedMessagesResponseDto,
    _$PaginatedMessagesResponseDto,
  ];

  @override
  final String wireName = r'PaginatedMessagesResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaginatedMessagesResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(MessageResponseDto)]),
    );
    if (object.nextCursor != null) {
      yield r'nextCursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaginatedMessagesResponseDto object, {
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
    required PaginatedMessagesResponseDtoBuilder result,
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
                      FullType(MessageResponseDto),
                    ]),
                  )
                  as BuiltList<MessageResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'nextCursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'hasMore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PaginatedMessagesResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaginatedMessagesResponseDtoBuilder();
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
