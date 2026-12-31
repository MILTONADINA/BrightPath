//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/cohort_membership_draft_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_membership_draft_page_view.g.dart';

/// CohortMembershipDraftPageView
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class CohortMembershipDraftPageView
    implements
        Built<CohortMembershipDraftPageView,
            CohortMembershipDraftPageViewBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<CohortMembershipDraftView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  CohortMembershipDraftPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  CohortMembershipDraftPageView._();

  factory CohortMembershipDraftPageView(
          [void updates(CohortMembershipDraftPageViewBuilder b)]) =
      _$CohortMembershipDraftPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortMembershipDraftPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortMembershipDraftPageView> get serializer =>
      _$CohortMembershipDraftPageViewSerializer();
}

class _$CohortMembershipDraftPageViewSerializer
    implements PrimitiveSerializer<CohortMembershipDraftPageView> {
  @override
  final Iterable<Type> types = const [
    CohortMembershipDraftPageView,
    _$CohortMembershipDraftPageView
  ];

  @override
  final String wireName = r'CohortMembershipDraftPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortMembershipDraftPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CohortMembershipDraftView)]),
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
          const FullType(CohortMembershipDraftPageViewPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortMembershipDraftPageView object, {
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
    required CohortMembershipDraftPageViewBuilder result,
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
                BuiltList, [FullType(CohortMembershipDraftView)]),
          ) as BuiltList<CohortMembershipDraftView>;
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
                const FullType(CohortMembershipDraftPageViewPaginationEnum),
          ) as CohortMembershipDraftPageViewPaginationEnum;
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
  CohortMembershipDraftPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortMembershipDraftPageViewBuilder();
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

class CohortMembershipDraftPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CohortMembershipDraftPageViewPaginationEnum LIVE_KEYSET =
      _$cohortMembershipDraftPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<CohortMembershipDraftPageViewPaginationEnum>
      get serializer => _$cohortMembershipDraftPageViewPaginationEnumSerializer;

  const CohortMembershipDraftPageViewPaginationEnum._(String name)
      : super(name);

  static BuiltSet<CohortMembershipDraftPageViewPaginationEnum> get values =>
      _$cohortMembershipDraftPageViewPaginationEnumValues;
  static CohortMembershipDraftPageViewPaginationEnum valueOf(String name) =>
      _$cohortMembershipDraftPageViewPaginationEnumValueOf(name);
}
