//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_discovery_meta_dto.g.dart';

/// ReleaseDiscoveryMetaDto
///
/// Properties:
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class ReleaseDiscoveryMetaDto
    implements Built<ReleaseDiscoveryMetaDto, ReleaseDiscoveryMetaDtoBuilder> {
  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  ReleaseDiscoveryMetaDto._();

  factory ReleaseDiscoveryMetaDto([
    void updates(ReleaseDiscoveryMetaDtoBuilder b),
  ]) = _$ReleaseDiscoveryMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseDiscoveryMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseDiscoveryMetaDto> get serializer =>
      _$ReleaseDiscoveryMetaDtoSerializer();
}

class _$ReleaseDiscoveryMetaDtoSerializer
    implements PrimitiveSerializer<ReleaseDiscoveryMetaDto> {
  @override
  final Iterable<Type> types = const [
    ReleaseDiscoveryMetaDto,
    _$ReleaseDiscoveryMetaDto,
  ];

  @override
  final String wireName = r'ReleaseDiscoveryMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseDiscoveryMetaDto object, {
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
    ReleaseDiscoveryMetaDto object, {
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
    required ReleaseDiscoveryMetaDtoBuilder result,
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
  ReleaseDiscoveryMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseDiscoveryMetaDtoBuilder();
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
