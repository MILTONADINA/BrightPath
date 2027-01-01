//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/research_programme_choice_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_programme_list_view.g.dart';

/// ResearchProgrammeListView
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class ResearchProgrammeListView
    implements
        Built<ResearchProgrammeListView, ResearchProgrammeListViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  ResearchProgrammeListViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<ResearchProgrammeChoiceView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ResearchProgrammeListView._();

  factory ResearchProgrammeListView(
          [void updates(ResearchProgrammeListViewBuilder b)]) =
      _$ResearchProgrammeListView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchProgrammeListViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchProgrammeListView> get serializer =>
      _$ResearchProgrammeListViewSerializer();
}

class _$ResearchProgrammeListViewSerializer
    implements PrimitiveSerializer<ResearchProgrammeListView> {
  @override
  final Iterable<Type> types = const [
    ResearchProgrammeListView,
    _$ResearchProgrammeListView
  ];

  @override
  final String wireName = r'ResearchProgrammeListView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchProgrammeListView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(ResearchProgrammeListViewPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(ResearchProgrammeChoiceView)]),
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
    ResearchProgrammeListView object, {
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
    required ResearchProgrammeListViewBuilder result,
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
                const FullType(ResearchProgrammeListViewPaginationEnum),
          ) as ResearchProgrammeListViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ResearchProgrammeChoiceView)]),
          ) as BuiltList<ResearchProgrammeChoiceView>;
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
  ResearchProgrammeListView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchProgrammeListViewBuilder();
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

class ResearchProgrammeListViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ResearchProgrammeListViewPaginationEnum LIVE_KEYSET =
      _$researchProgrammeListViewPaginationEnum_LIVE_KEYSET;

  static Serializer<ResearchProgrammeListViewPaginationEnum> get serializer =>
      _$researchProgrammeListViewPaginationEnumSerializer;

  const ResearchProgrammeListViewPaginationEnum._(String name) : super(name);

  static BuiltSet<ResearchProgrammeListViewPaginationEnum> get values =>
      _$researchProgrammeListViewPaginationEnumValues;
  static ResearchProgrammeListViewPaginationEnum valueOf(String name) =>
      _$researchProgrammeListViewPaginationEnumValueOf(name);
}
