//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'paged_read_page_dto.g.dart';

/// PagedReadPageDto
///
/// Properties:
/// * [snapshotDigest] - Digest of this page captured at SNAPSHOT_BOUND (hex SHA-256)
/// * [readDigest] - Digest of the same page read during generation (hex SHA-256)
/// * [rowCount]
@BuiltValue()
abstract class PagedReadPageDto
    implements Built<PagedReadPageDto, PagedReadPageDtoBuilder> {
  /// Digest of this page captured at SNAPSHOT_BOUND (hex SHA-256)
  @BuiltValueField(wireName: r'snapshot_digest')
  String get snapshotDigest;

  /// Digest of the same page read during generation (hex SHA-256)
  @BuiltValueField(wireName: r'read_digest')
  String get readDigest;

  @BuiltValueField(wireName: r'row_count')
  num get rowCount;

  PagedReadPageDto._();

  factory PagedReadPageDto([void updates(PagedReadPageDtoBuilder b)]) =
      _$PagedReadPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PagedReadPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PagedReadPageDto> get serializer =>
      _$PagedReadPageDtoSerializer();
}

class _$PagedReadPageDtoSerializer
    implements PrimitiveSerializer<PagedReadPageDto> {
  @override
  final Iterable<Type> types = const [PagedReadPageDto, _$PagedReadPageDto];

  @override
  final String wireName = r'PagedReadPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PagedReadPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'snapshot_digest';
    yield serializers.serialize(
      object.snapshotDigest,
      specifiedType: const FullType(String),
    );
    yield r'read_digest';
    yield serializers.serialize(
      object.readDigest,
      specifiedType: const FullType(String),
    );
    yield r'row_count';
    yield serializers.serialize(
      object.rowCount,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PagedReadPageDto object, {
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
    required PagedReadPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'snapshot_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.snapshotDigest = valueDes;
          break;
        case r'read_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.readDigest = valueDes;
          break;
        case r'row_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.rowCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PagedReadPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PagedReadPageDtoBuilder();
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
