//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conversation_page_meta_dto.g.dart';

/// ConversationPageMetaDto
///
/// Properties:
/// * [total] - Total conversations visible to the caller
/// * [limit] - Maximum rows returned in this page
/// * [hasMore] - Whether another page is available
/// * [nextCursor] - Opaque cursor for the next page
@BuiltValue()
abstract class ConversationPageMetaDto
    implements Built<ConversationPageMetaDto, ConversationPageMetaDtoBuilder> {
  /// Total conversations visible to the caller
  @BuiltValueField(wireName: r'total')
  num get total;

  /// Maximum rows returned in this page
  @BuiltValueField(wireName: r'limit')
  num get limit;

  /// Whether another page is available
  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  /// Opaque cursor for the next page
  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  ConversationPageMetaDto._();

  factory ConversationPageMetaDto([
    void updates(ConversationPageMetaDtoBuilder b),
  ]) = _$ConversationPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConversationPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConversationPageMetaDto> get serializer =>
      _$ConversationPageMetaDtoSerializer();
}

class _$ConversationPageMetaDtoSerializer
    implements PrimitiveSerializer<ConversationPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    ConversationPageMetaDto,
    _$ConversationPageMetaDto,
  ];

  @override
  final String wireName = r'ConversationPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConversationPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    if (object.nextCursor != null) {
      yield r'nextCursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ConversationPageMetaDto object, {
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
    required ConversationPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.total = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConversationPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConversationPageMetaDtoBuilder();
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
