//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'audit_search_meta_dto.g.dart';

/// AuditSearchMetaDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [hasMore]
/// * [nextCursor] - Opaque cursor for the next page; null on the last page.
@BuiltValue()
abstract class AuditSearchMetaDto
    implements Built<AuditSearchMetaDto, AuditSearchMetaDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  int get total;

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  /// Opaque cursor for the next page; null on the last page.
  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  AuditSearchMetaDto._();

  factory AuditSearchMetaDto([void updates(AuditSearchMetaDtoBuilder b)]) =
      _$AuditSearchMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuditSearchMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuditSearchMetaDto> get serializer =>
      _$AuditSearchMetaDtoSerializer();
}

class _$AuditSearchMetaDtoSerializer
    implements PrimitiveSerializer<AuditSearchMetaDto> {
  @override
  final Iterable<Type> types = const [AuditSearchMetaDto, _$AuditSearchMetaDto];

  @override
  final String wireName = r'AuditSearchMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuditSearchMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(int),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(int),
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
    AuditSearchMetaDto object, {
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
    required AuditSearchMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.total = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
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
  AuditSearchMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuditSearchMetaDtoBuilder();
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
