//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_driver_page_meta_dto.g.dart';

/// TransportDriverPageMetaDto
///
/// Properties:
/// * [page]
/// * [limit]
/// * [total]
/// * [hasMore]
@BuiltValue()
abstract class TransportDriverPageMetaDto
    implements
        Built<TransportDriverPageMetaDto, TransportDriverPageMetaDtoBuilder> {
  @BuiltValueField(wireName: r'page')
  num get page;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  TransportDriverPageMetaDto._();

  factory TransportDriverPageMetaDto([
    void updates(TransportDriverPageMetaDtoBuilder b),
  ]) = _$TransportDriverPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportDriverPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportDriverPageMetaDto> get serializer =>
      _$TransportDriverPageMetaDtoSerializer();
}

class _$TransportDriverPageMetaDtoSerializer
    implements PrimitiveSerializer<TransportDriverPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    TransportDriverPageMetaDto,
    _$TransportDriverPageMetaDto,
  ];

  @override
  final String wireName = r'TransportDriverPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportDriverPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'page';
    yield serializers.serialize(
      object.page,
      specifiedType: const FullType(num),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TransportDriverPageMetaDto object, {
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
    required TransportDriverPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'page':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.page = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
          break;
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.total = valueDes;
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
  TransportDriverPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportDriverPageMetaDtoBuilder();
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
