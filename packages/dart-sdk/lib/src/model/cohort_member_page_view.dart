//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_member_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_member_page_view.g.dart';

/// CohortMemberPageView
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class CohortMemberPageView
    implements Built<CohortMemberPageView, CohortMemberPageViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  CohortMemberPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<CohortMemberView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  CohortMemberPageView._();

  factory CohortMemberPageView([void updates(CohortMemberPageViewBuilder b)]) =
      _$CohortMemberPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortMemberPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortMemberPageView> get serializer =>
      _$CohortMemberPageViewSerializer();
}

class _$CohortMemberPageViewSerializer
    implements PrimitiveSerializer<CohortMemberPageView> {
  @override
  final Iterable<Type> types = const [
    CohortMemberPageView,
    _$CohortMemberPageView
  ];

  @override
  final String wireName = r'CohortMemberPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortMemberPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(CohortMemberPageViewPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(CohortMemberView)]),
    );
    yield r'next_cursor';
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
    CohortMemberPageView object, {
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
    required CohortMemberPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CohortMemberPageViewPaginationEnum),
          ) as CohortMemberPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(CohortMemberView)]),
          ) as BuiltList<CohortMemberView>;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortMemberPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortMemberPageViewBuilder();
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

class CohortMemberPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CohortMemberPageViewPaginationEnum LIVE_KEYSET =
      _$cohortMemberPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<CohortMemberPageViewPaginationEnum> get serializer =>
      _$cohortMemberPageViewPaginationEnumSerializer;

  const CohortMemberPageViewPaginationEnum._(String name) : super(name);

  static BuiltSet<CohortMemberPageViewPaginationEnum> get values =>
      _$cohortMemberPageViewPaginationEnumValues;
  static CohortMemberPageViewPaginationEnum valueOf(String name) =>
      _$cohortMemberPageViewPaginationEnumValueOf(name);
}
