//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'capped_list_meta_dto.g.dart';

/// CappedListMetaDto
///
/// Properties:
/// * [total] - Exact count of rows matching the same filter
/// * [limit] - Page size applied (max 100)
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class CappedListMetaDto
    implements Built<CappedListMetaDto, CappedListMetaDtoBuilder> {
  /// Exact count of rows matching the same filter
  @BuiltValueField(wireName: r'total')
  num get total;

  /// Page size applied (max 100)
  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  CappedListMetaDto._();

  factory CappedListMetaDto([void updates(CappedListMetaDtoBuilder b)]) =
      _$CappedListMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CappedListMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CappedListMetaDto> get serializer =>
      _$CappedListMetaDtoSerializer();
}

class _$CappedListMetaDtoSerializer
    implements PrimitiveSerializer<CappedListMetaDto> {
  @override
  final Iterable<Type> types = const [CappedListMetaDto, _$CappedListMetaDto];

  @override
  final String wireName = r'CappedListMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CappedListMetaDto object, {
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
    CappedListMetaDto object, {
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
    required CappedListMetaDtoBuilder result,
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
  CappedListMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CappedListMetaDtoBuilder();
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
