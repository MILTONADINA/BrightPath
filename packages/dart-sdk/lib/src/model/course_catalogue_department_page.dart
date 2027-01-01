//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/course_catalogue_department_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_catalogue_department_page.g.dart';

/// CourseCatalogueDepartmentPage
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class CourseCatalogueDepartmentPage
    implements
        Built<CourseCatalogueDepartmentPage,
            CourseCatalogueDepartmentPageBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<CourseCatalogueDepartmentView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  CourseCatalogueDepartmentPagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  CourseCatalogueDepartmentPage._();

  factory CourseCatalogueDepartmentPage(
          [void updates(CourseCatalogueDepartmentPageBuilder b)]) =
      _$CourseCatalogueDepartmentPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseCatalogueDepartmentPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseCatalogueDepartmentPage> get serializer =>
      _$CourseCatalogueDepartmentPageSerializer();
}

class _$CourseCatalogueDepartmentPageSerializer
    implements PrimitiveSerializer<CourseCatalogueDepartmentPage> {
  @override
  final Iterable<Type> types = const [
    CourseCatalogueDepartmentPage,
    _$CourseCatalogueDepartmentPage
  ];

  @override
  final String wireName = r'CourseCatalogueDepartmentPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseCatalogueDepartmentPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CourseCatalogueDepartmentView)]),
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
      specifiedType:
          const FullType(CourseCatalogueDepartmentPagePaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseCatalogueDepartmentPage object, {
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
    required CourseCatalogueDepartmentPageBuilder result,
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
                BuiltList, [FullType(CourseCatalogueDepartmentView)]),
          ) as BuiltList<CourseCatalogueDepartmentView>;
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
                const FullType(CourseCatalogueDepartmentPagePaginationEnum),
          ) as CourseCatalogueDepartmentPagePaginationEnum;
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
  CourseCatalogueDepartmentPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseCatalogueDepartmentPageBuilder();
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

class CourseCatalogueDepartmentPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CourseCatalogueDepartmentPagePaginationEnum LIVE_KEYSET =
      _$courseCatalogueDepartmentPagePaginationEnum_LIVE_KEYSET;

  static Serializer<CourseCatalogueDepartmentPagePaginationEnum>
      get serializer => _$courseCatalogueDepartmentPagePaginationEnumSerializer;

  const CourseCatalogueDepartmentPagePaginationEnum._(String name)
      : super(name);

  static BuiltSet<CourseCatalogueDepartmentPagePaginationEnum> get values =>
      _$courseCatalogueDepartmentPagePaginationEnumValues;
  static CourseCatalogueDepartmentPagePaginationEnum valueOf(String name) =>
      _$courseCatalogueDepartmentPagePaginationEnumValueOf(name);
}
