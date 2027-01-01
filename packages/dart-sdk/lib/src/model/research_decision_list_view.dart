//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/research_decision_list_item_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_decision_list_view.g.dart';

/// ResearchDecisionListView
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class ResearchDecisionListView
    implements
        Built<ResearchDecisionListView, ResearchDecisionListViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  ResearchDecisionListViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<ResearchDecisionListItemView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ResearchDecisionListView._();

  factory ResearchDecisionListView(
          [void updates(ResearchDecisionListViewBuilder b)]) =
      _$ResearchDecisionListView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchDecisionListViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchDecisionListView> get serializer =>
      _$ResearchDecisionListViewSerializer();
}

class _$ResearchDecisionListViewSerializer
    implements PrimitiveSerializer<ResearchDecisionListView> {
  @override
  final Iterable<Type> types = const [
    ResearchDecisionListView,
    _$ResearchDecisionListView
  ];

  @override
  final String wireName = r'ResearchDecisionListView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchDecisionListView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(ResearchDecisionListViewPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(ResearchDecisionListItemView)]),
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
    ResearchDecisionListView object, {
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
    required ResearchDecisionListViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ResearchDecisionListViewPaginationEnum),
          ) as ResearchDecisionListViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ResearchDecisionListItemView)]),
          ) as BuiltList<ResearchDecisionListItemView>;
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
  ResearchDecisionListView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchDecisionListViewBuilder();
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

class ResearchDecisionListViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ResearchDecisionListViewPaginationEnum LIVE_KEYSET =
      _$researchDecisionListViewPaginationEnum_LIVE_KEYSET;

  static Serializer<ResearchDecisionListViewPaginationEnum> get serializer =>
      _$researchDecisionListViewPaginationEnumSerializer;

  const ResearchDecisionListViewPaginationEnum._(String name) : super(name);

  static BuiltSet<ResearchDecisionListViewPaginationEnum> get values =>
      _$researchDecisionListViewPaginationEnumValues;
  static ResearchDecisionListViewPaginationEnum valueOf(String name) =>
      _$researchDecisionListViewPaginationEnumValueOf(name);
}
