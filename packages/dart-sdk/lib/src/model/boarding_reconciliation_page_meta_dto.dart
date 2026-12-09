//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_reconciliation_page_meta_dto.g.dart';

/// BoardingReconciliationPageMetaDto
///
/// Properties:
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class BoardingReconciliationPageMetaDto
    implements
        Built<
          BoardingReconciliationPageMetaDto,
          BoardingReconciliationPageMetaDtoBuilder
        > {
  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  BoardingReconciliationPageMetaDto._();

  factory BoardingReconciliationPageMetaDto([
    void updates(BoardingReconciliationPageMetaDtoBuilder b),
  ]) = _$BoardingReconciliationPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingReconciliationPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingReconciliationPageMetaDto> get serializer =>
      _$BoardingReconciliationPageMetaDtoSerializer();
}

class _$BoardingReconciliationPageMetaDtoSerializer
    implements PrimitiveSerializer<BoardingReconciliationPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    BoardingReconciliationPageMetaDto,
    _$BoardingReconciliationPageMetaDto,
  ];

  @override
  final String wireName = r'BoardingReconciliationPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingReconciliationPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingReconciliationPageMetaDto object, {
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
    required BoardingReconciliationPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  BoardingReconciliationPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingReconciliationPageMetaDtoBuilder();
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
