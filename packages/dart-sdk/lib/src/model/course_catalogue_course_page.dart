//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/course_catalogue_counts_view.dart';
import 'package:brightpath_api/src/model/course_catalogue_course_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_catalogue_course_page.g.dart';

/// CourseCatalogueCoursePage
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [counts]
/// * [pagination]
@BuiltValue()
abstract class CourseCatalogueCoursePage
    implements
        Built<CourseCatalogueCoursePage, CourseCatalogueCoursePageBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<CourseCatalogueCourseView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'counts')
  CourseCatalogueCountsView get counts;

  @BuiltValueField(wireName: r'pagination')
  CourseCatalogueCoursePagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  CourseCatalogueCoursePage._();

  factory CourseCatalogueCoursePage(
          [void updates(CourseCatalogueCoursePageBuilder b)]) =
      _$CourseCatalogueCoursePage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseCatalogueCoursePageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseCatalogueCoursePage> get serializer =>
      _$CourseCatalogueCoursePageSerializer();
}

class _$CourseCatalogueCoursePageSerializer
    implements PrimitiveSerializer<CourseCatalogueCoursePage> {
  @override
  final Iterable<Type> types = const [
    CourseCatalogueCoursePage,
    _$CourseCatalogueCoursePage
  ];

  @override
  final String wireName = r'CourseCatalogueCoursePage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseCatalogueCoursePage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CourseCatalogueCourseView)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'counts';
    yield serializers.serialize(
      object.counts,
      specifiedType: const FullType(CourseCatalogueCountsView),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(CourseCatalogueCoursePagePaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseCatalogueCoursePage object, {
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
    required CourseCatalogueCoursePageBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(CourseCatalogueCourseView)]),
          ) as BuiltList<CourseCatalogueCourseView>;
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
        case r'counts':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CourseCatalogueCountsView),
          ) as CourseCatalogueCountsView;
          result.counts.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CourseCatalogueCoursePagePaginationEnum),
          ) as CourseCatalogueCoursePagePaginationEnum;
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
  CourseCatalogueCoursePage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseCatalogueCoursePageBuilder();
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

class CourseCatalogueCoursePagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CourseCatalogueCoursePagePaginationEnum LIVE_KEYSET =
      _$courseCatalogueCoursePagePaginationEnum_LIVE_KEYSET;

  static Serializer<CourseCatalogueCoursePagePaginationEnum> get serializer =>
      _$courseCatalogueCoursePagePaginationEnumSerializer;

  const CourseCatalogueCoursePagePaginationEnum._(String name) : super(name);

  static BuiltSet<CourseCatalogueCoursePagePaginationEnum> get values =>
      _$courseCatalogueCoursePagePaginationEnumValues;
  static CourseCatalogueCoursePagePaginationEnum valueOf(String name) =>
      _$courseCatalogueCoursePagePaginationEnumValueOf(name);
}
