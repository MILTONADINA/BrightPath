//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'keyset_page_meta_dto.g.dart';

/// KeysetPageMetaDto
///
/// Properties:
/// * [limit] - Page size applied
/// * [hasMore] - True when more rows follow this page
/// * [nextCursor] - Opaque cursor for the next page, null on the last page
/// * [mode]
@BuiltValue()
abstract class KeysetPageMetaDto
    implements Built<KeysetPageMetaDto, KeysetPageMetaDtoBuilder> {
  /// Page size applied
  @BuiltValueField(wireName: r'limit')
  int get limit;

  /// True when more rows follow this page
  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  /// Opaque cursor for the next page, null on the last page
  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'mode')
  KeysetPageMetaDtoModeEnum get mode;
  // enum modeEnum {  LIVE_KEYSET,  };

  KeysetPageMetaDto._();

  factory KeysetPageMetaDto([void updates(KeysetPageMetaDtoBuilder b)]) =
      _$KeysetPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(KeysetPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<KeysetPageMetaDto> get serializer =>
      _$KeysetPageMetaDtoSerializer();
}

class _$KeysetPageMetaDtoSerializer
    implements PrimitiveSerializer<KeysetPageMetaDto> {
  @override
  final Iterable<Type> types = const [KeysetPageMetaDto, _$KeysetPageMetaDto];

  @override
  final String wireName = r'KeysetPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    KeysetPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'mode';
    yield serializers.serialize(
      object.mode,
      specifiedType: const FullType(KeysetPageMetaDtoModeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    KeysetPageMetaDto object, {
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
    required KeysetPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'nextCursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'mode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(KeysetPageMetaDtoModeEnum),
          ) as KeysetPageMetaDtoModeEnum;
          result.mode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  KeysetPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = KeysetPageMetaDtoBuilder();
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

class KeysetPageMetaDtoModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const KeysetPageMetaDtoModeEnum LIVE_KEYSET =
      _$keysetPageMetaDtoModeEnum_LIVE_KEYSET;

  static Serializer<KeysetPageMetaDtoModeEnum> get serializer =>
      _$keysetPageMetaDtoModeEnumSerializer;

  const KeysetPageMetaDtoModeEnum._(String name) : super(name);

  static BuiltSet<KeysetPageMetaDtoModeEnum> get values =>
      _$keysetPageMetaDtoModeEnumValues;
  static KeysetPageMetaDtoModeEnum valueOf(String name) =>
      _$keysetPageMetaDtoModeEnumValueOf(name);
}
