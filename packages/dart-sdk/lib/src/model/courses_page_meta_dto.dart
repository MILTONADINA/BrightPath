//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'courses_page_meta_dto.g.dart';

/// CoursesPageMetaDto
///
/// Properties:
/// * [total]
/// * [page]
/// * [limit]
/// * [hasMore]
/// * [pageCount]
/// * [cohortTotal]
/// * [completeness]
/// * [asOf]
/// * [scopeDigest]
@BuiltValue()
abstract class CoursesPageMetaDto
    implements Built<CoursesPageMetaDto, CoursesPageMetaDtoBuilder> {
  @BuiltValueField(wireName: r'total')
  int get total;

  @BuiltValueField(wireName: r'page')
  int get page;

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'page_count')
  int get pageCount;

  @BuiltValueField(wireName: r'cohort_total')
  int get cohortTotal;

  @BuiltValueField(wireName: r'completeness')
  CoursesPageMetaDtoCompletenessEnum get completeness;
  // enum completenessEnum {  SNAPSHOT,  };

  @BuiltValueField(wireName: r'as_of')
  DateTime get asOf;

  @BuiltValueField(wireName: r'scope_digest')
  String get scopeDigest;

  CoursesPageMetaDto._();

  factory CoursesPageMetaDto([void updates(CoursesPageMetaDtoBuilder b)]) =
      _$CoursesPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CoursesPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CoursesPageMetaDto> get serializer =>
      _$CoursesPageMetaDtoSerializer();
}

class _$CoursesPageMetaDtoSerializer
    implements PrimitiveSerializer<CoursesPageMetaDto> {
  @override
  final Iterable<Type> types = const [CoursesPageMetaDto, _$CoursesPageMetaDto];

  @override
  final String wireName = r'CoursesPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CoursesPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(int),
    );
    yield r'page';
    yield serializers.serialize(
      object.page,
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
    yield r'page_count';
    yield serializers.serialize(
      object.pageCount,
      specifiedType: const FullType(int),
    );
    yield r'cohort_total';
    yield serializers.serialize(
      object.cohortTotal,
      specifiedType: const FullType(int),
    );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(CoursesPageMetaDtoCompletenessEnum),
    );
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(DateTime),
    );
    yield r'scope_digest';
    yield serializers.serialize(
      object.scopeDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CoursesPageMetaDto object, {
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
    required CoursesPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.total = valueDes;
          break;
        case r'page':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.page = valueDes;
          break;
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
        case r'page_count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.pageCount = valueDes;
          break;
        case r'cohort_total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.cohortTotal = valueDes;
          break;
        case r'completeness':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CoursesPageMetaDtoCompletenessEnum),
          ) as CoursesPageMetaDtoCompletenessEnum;
          result.completeness = valueDes;
          break;
        case r'as_of':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.asOf = valueDes;
          break;
        case r'scope_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.scopeDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CoursesPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CoursesPageMetaDtoBuilder();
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

class CoursesPageMetaDtoCompletenessEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SNAPSHOT')
  static const CoursesPageMetaDtoCompletenessEnum SNAPSHOT =
      _$coursesPageMetaDtoCompletenessEnum_SNAPSHOT;

  static Serializer<CoursesPageMetaDtoCompletenessEnum> get serializer =>
      _$coursesPageMetaDtoCompletenessEnumSerializer;

  const CoursesPageMetaDtoCompletenessEnum._(String name) : super(name);

  static BuiltSet<CoursesPageMetaDtoCompletenessEnum> get values =>
      _$coursesPageMetaDtoCompletenessEnumValues;
  static CoursesPageMetaDtoCompletenessEnum valueOf(String name) =>
      _$coursesPageMetaDtoCompletenessEnumValueOf(name);
}
