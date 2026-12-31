//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_section_link_page_meta_dto.g.dart';

/// CohortSectionLinkPageMetaDto
///
/// Properties:
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class CohortSectionLinkPageMetaDto
    implements
        Built<CohortSectionLinkPageMetaDto,
            CohortSectionLinkPageMetaDtoBuilder> {
  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  CohortSectionLinkPageMetaDto._();

  factory CohortSectionLinkPageMetaDto(
          [void updates(CohortSectionLinkPageMetaDtoBuilder b)]) =
      _$CohortSectionLinkPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortSectionLinkPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortSectionLinkPageMetaDto> get serializer =>
      _$CohortSectionLinkPageMetaDtoSerializer();
}

class _$CohortSectionLinkPageMetaDtoSerializer
    implements PrimitiveSerializer<CohortSectionLinkPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    CohortSectionLinkPageMetaDto,
    _$CohortSectionLinkPageMetaDto
  ];

  @override
  final String wireName = r'CohortSectionLinkPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortSectionLinkPageMetaDto object, {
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
    CohortSectionLinkPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CohortSectionLinkPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortSectionLinkPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortSectionLinkPageMetaDtoBuilder();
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
