//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_choice_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_choice_page_view.g.dart';

/// CohortChoicePageView
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class CohortChoicePageView
    implements Built<CohortChoicePageView, CohortChoicePageViewBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<CohortChoiceView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  CohortChoicePageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  CohortChoicePageView._();

  factory CohortChoicePageView([void updates(CohortChoicePageViewBuilder b)]) =
      _$CohortChoicePageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortChoicePageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortChoicePageView> get serializer =>
      _$CohortChoicePageViewSerializer();
}

class _$CohortChoicePageViewSerializer
    implements PrimitiveSerializer<CohortChoicePageView> {
  @override
  final Iterable<Type> types = const [
    CohortChoicePageView,
    _$CohortChoicePageView
  ];

  @override
  final String wireName = r'CohortChoicePageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortChoicePageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(CohortChoiceView)]),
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
      specifiedType: const FullType(CohortChoicePageViewPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortChoicePageView object, {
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
    required CohortChoicePageViewBuilder result,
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
                const FullType(BuiltList, [FullType(CohortChoiceView)]),
          ) as BuiltList<CohortChoiceView>;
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
            specifiedType: const FullType(CohortChoicePageViewPaginationEnum),
          ) as CohortChoicePageViewPaginationEnum;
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
  CohortChoicePageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortChoicePageViewBuilder();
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

class CohortChoicePageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CohortChoicePageViewPaginationEnum LIVE_KEYSET =
      _$cohortChoicePageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<CohortChoicePageViewPaginationEnum> get serializer =>
      _$cohortChoicePageViewPaginationEnumSerializer;

  const CohortChoicePageViewPaginationEnum._(String name) : super(name);

  static BuiltSet<CohortChoicePageViewPaginationEnum> get values =>
      _$cohortChoicePageViewPaginationEnumValues;
  static CohortChoicePageViewPaginationEnum valueOf(String name) =>
      _$cohortChoicePageViewPaginationEnumValueOf(name);
}
