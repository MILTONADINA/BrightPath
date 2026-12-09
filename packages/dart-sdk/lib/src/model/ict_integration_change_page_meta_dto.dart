//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_integration_change_page_meta_dto.g.dart';

/// IctIntegrationChangePageMetaDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class IctIntegrationChangePageMetaDto
    implements
        Built<
          IctIntegrationChangePageMetaDto,
          IctIntegrationChangePageMetaDtoBuilder
        > {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  IctIntegrationChangePageMetaDto._();

  factory IctIntegrationChangePageMetaDto([
    void updates(IctIntegrationChangePageMetaDtoBuilder b),
  ]) = _$IctIntegrationChangePageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctIntegrationChangePageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctIntegrationChangePageMetaDto> get serializer =>
      _$IctIntegrationChangePageMetaDtoSerializer();
}

class _$IctIntegrationChangePageMetaDtoSerializer
    implements PrimitiveSerializer<IctIntegrationChangePageMetaDto> {
  @override
  final Iterable<Type> types = const [
    IctIntegrationChangePageMetaDto,
    _$IctIntegrationChangePageMetaDto,
  ];

  @override
  final String wireName = r'IctIntegrationChangePageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctIntegrationChangePageMetaDto object, {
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
    IctIntegrationChangePageMetaDto object, {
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
    required IctIntegrationChangePageMetaDtoBuilder result,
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
  IctIntegrationChangePageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctIntegrationChangePageMetaDtoBuilder();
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
