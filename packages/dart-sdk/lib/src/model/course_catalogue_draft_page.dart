//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/course_catalogue_draft_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_catalogue_draft_page.g.dart';

/// CourseCatalogueDraftPage
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class CourseCatalogueDraftPage
    implements
        Built<CourseCatalogueDraftPage, CourseCatalogueDraftPageBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<CourseCatalogueDraftView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  CourseCatalogueDraftPagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  CourseCatalogueDraftPage._();

  factory CourseCatalogueDraftPage(
          [void updates(CourseCatalogueDraftPageBuilder b)]) =
      _$CourseCatalogueDraftPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseCatalogueDraftPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseCatalogueDraftPage> get serializer =>
      _$CourseCatalogueDraftPageSerializer();
}

class _$CourseCatalogueDraftPageSerializer
    implements PrimitiveSerializer<CourseCatalogueDraftPage> {
  @override
  final Iterable<Type> types = const [
    CourseCatalogueDraftPage,
    _$CourseCatalogueDraftPage
  ];

  @override
  final String wireName = r'CourseCatalogueDraftPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseCatalogueDraftPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CourseCatalogueDraftView)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(CourseCatalogueDraftPagePaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseCatalogueDraftPage object, {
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
    required CourseCatalogueDraftPageBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(CourseCatalogueDraftView)]),
          ) as BuiltList<CourseCatalogueDraftView>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CourseCatalogueDraftPagePaginationEnum),
          ) as CourseCatalogueDraftPagePaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CourseCatalogueDraftPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseCatalogueDraftPageBuilder();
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

class CourseCatalogueDraftPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CourseCatalogueDraftPagePaginationEnum LIVE_KEYSET =
      _$courseCatalogueDraftPagePaginationEnum_LIVE_KEYSET;

  static Serializer<CourseCatalogueDraftPagePaginationEnum> get serializer =>
      _$courseCatalogueDraftPagePaginationEnumSerializer;

  const CourseCatalogueDraftPagePaginationEnum._(String name) : super(name);

  static BuiltSet<CourseCatalogueDraftPagePaginationEnum> get values =>
      _$courseCatalogueDraftPagePaginationEnumValues;
  static CourseCatalogueDraftPagePaginationEnum valueOf(String name) =>
      _$courseCatalogueDraftPagePaginationEnumValueOf(name);
}
