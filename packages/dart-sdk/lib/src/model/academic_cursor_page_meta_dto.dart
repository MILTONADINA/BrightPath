//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_cursor_page_meta_dto.g.dart';

/// AcademicCursorPageMetaDto
///
/// Properties:
/// * [total] - Rows matching the query
/// * [limit]
/// * [hasMore] - True when rows remain past this page
/// * [nextCursor] - Opaque cursor for the next page; send it as `after`
@BuiltValue()
abstract class AcademicCursorPageMetaDto
    implements
        Built<AcademicCursorPageMetaDto, AcademicCursorPageMetaDtoBuilder> {
  /// Rows matching the query
  @BuiltValueField(wireName: r'total')
  int get total;

  @BuiltValueField(wireName: r'limit')
  int get limit;

  /// True when rows remain past this page
  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  /// Opaque cursor for the next page; send it as `after`
  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  AcademicCursorPageMetaDto._();

  factory AcademicCursorPageMetaDto([
    void updates(AcademicCursorPageMetaDtoBuilder b),
  ]) = _$AcademicCursorPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicCursorPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicCursorPageMetaDto> get serializer =>
      _$AcademicCursorPageMetaDtoSerializer();
}

class _$AcademicCursorPageMetaDtoSerializer
    implements PrimitiveSerializer<AcademicCursorPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    AcademicCursorPageMetaDto,
    _$AcademicCursorPageMetaDto,
  ];

  @override
  final String wireName = r'AcademicCursorPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicCursorPageMetaDto object, {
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
    AcademicCursorPageMetaDto object, {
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
    required AcademicCursorPageMetaDtoBuilder result,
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
  AcademicCursorPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicCursorPageMetaDtoBuilder();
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
