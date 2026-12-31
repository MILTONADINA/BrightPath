//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_membership_version_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_membership_version_page_view.g.dart';

/// CohortMembershipVersionPageView
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class CohortMembershipVersionPageView
    implements
        Built<CohortMembershipVersionPageView,
            CohortMembershipVersionPageViewBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<CohortMembershipVersionView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  CohortMembershipVersionPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  CohortMembershipVersionPageView._();

  factory CohortMembershipVersionPageView(
          [void updates(CohortMembershipVersionPageViewBuilder b)]) =
      _$CohortMembershipVersionPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortMembershipVersionPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortMembershipVersionPageView> get serializer =>
      _$CohortMembershipVersionPageViewSerializer();
}

class _$CohortMembershipVersionPageViewSerializer
    implements PrimitiveSerializer<CohortMembershipVersionPageView> {
  @override
  final Iterable<Type> types = const [
    CohortMembershipVersionPageView,
    _$CohortMembershipVersionPageView
  ];

  @override
  final String wireName = r'CohortMembershipVersionPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortMembershipVersionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CohortMembershipVersionView)]),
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
          const FullType(CohortMembershipVersionPageViewPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortMembershipVersionPageView object, {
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
    required CohortMembershipVersionPageViewBuilder result,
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
                BuiltList, [FullType(CohortMembershipVersionView)]),
          ) as BuiltList<CohortMembershipVersionView>;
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
                const FullType(CohortMembershipVersionPageViewPaginationEnum),
          ) as CohortMembershipVersionPageViewPaginationEnum;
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
  CohortMembershipVersionPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortMembershipVersionPageViewBuilder();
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

class CohortMembershipVersionPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CohortMembershipVersionPageViewPaginationEnum LIVE_KEYSET =
      _$cohortMembershipVersionPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<CohortMembershipVersionPageViewPaginationEnum>
      get serializer =>
          _$cohortMembershipVersionPageViewPaginationEnumSerializer;

  const CohortMembershipVersionPageViewPaginationEnum._(String name)
      : super(name);

  static BuiltSet<CohortMembershipVersionPageViewPaginationEnum> get values =>
      _$cohortMembershipVersionPageViewPaginationEnumValues;
  static CohortMembershipVersionPageViewPaginationEnum valueOf(String name) =>
      _$cohortMembershipVersionPageViewPaginationEnumValueOf(name);
}
