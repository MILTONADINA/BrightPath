//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/research_decision_choice_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_decision_choice_list_view.g.dart';

/// ResearchDecisionChoiceListView
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class ResearchDecisionChoiceListView
    implements
        Built<ResearchDecisionChoiceListView,
            ResearchDecisionChoiceListViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  ResearchDecisionChoiceListViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<ResearchDecisionChoiceView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ResearchDecisionChoiceListView._();

  factory ResearchDecisionChoiceListView(
          [void updates(ResearchDecisionChoiceListViewBuilder b)]) =
      _$ResearchDecisionChoiceListView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchDecisionChoiceListViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchDecisionChoiceListView> get serializer =>
      _$ResearchDecisionChoiceListViewSerializer();
}

class _$ResearchDecisionChoiceListViewSerializer
    implements PrimitiveSerializer<ResearchDecisionChoiceListView> {
  @override
  final Iterable<Type> types = const [
    ResearchDecisionChoiceListView,
    _$ResearchDecisionChoiceListView
  ];

  @override
  final String wireName = r'ResearchDecisionChoiceListView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchDecisionChoiceListView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(ResearchDecisionChoiceListViewPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(ResearchDecisionChoiceView)]),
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
    ResearchDecisionChoiceListView object, {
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
    required ResearchDecisionChoiceListViewBuilder result,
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
                const FullType(ResearchDecisionChoiceListViewPaginationEnum),
          ) as ResearchDecisionChoiceListViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ResearchDecisionChoiceView)]),
          ) as BuiltList<ResearchDecisionChoiceView>;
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
  ResearchDecisionChoiceListView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchDecisionChoiceListViewBuilder();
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

class ResearchDecisionChoiceListViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ResearchDecisionChoiceListViewPaginationEnum LIVE_KEYSET =
      _$researchDecisionChoiceListViewPaginationEnum_LIVE_KEYSET;

  static Serializer<ResearchDecisionChoiceListViewPaginationEnum>
      get serializer =>
          _$researchDecisionChoiceListViewPaginationEnumSerializer;

  const ResearchDecisionChoiceListViewPaginationEnum._(String name)
      : super(name);

  static BuiltSet<ResearchDecisionChoiceListViewPaginationEnum> get values =>
      _$researchDecisionChoiceListViewPaginationEnumValues;
  static ResearchDecisionChoiceListViewPaginationEnum valueOf(String name) =>
      _$researchDecisionChoiceListViewPaginationEnumValueOf(name);
}
