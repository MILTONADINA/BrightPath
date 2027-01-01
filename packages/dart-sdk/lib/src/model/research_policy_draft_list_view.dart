//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/research_policy_draft_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/scheduled_research_publication.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_policy_draft_list_view.g.dart';

/// ResearchPolicyDraftListView
///
/// Properties:
/// * [scheduled]
/// * [pagination]
/// * [items]
/// * [headId] - Latest publication or withdrawal, in force or not yet.
/// * [nextBeforeRevision]
@BuiltValue()
abstract class ResearchPolicyDraftListView
    implements
        Built<ResearchPolicyDraftListView, ResearchPolicyDraftListViewBuilder> {
  @BuiltValueField(wireName: r'scheduled')
  ScheduledResearchPublication? get scheduled;

  @BuiltValueField(wireName: r'pagination')
  ResearchPolicyDraftListViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<ResearchPolicyDraftView> get items;

  /// Latest publication or withdrawal, in force or not yet.
  @BuiltValueField(wireName: r'head_id')
  String? get headId;

  @BuiltValueField(wireName: r'next_before_revision')
  num? get nextBeforeRevision;

  ResearchPolicyDraftListView._();

  factory ResearchPolicyDraftListView(
          [void updates(ResearchPolicyDraftListViewBuilder b)]) =
      _$ResearchPolicyDraftListView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchPolicyDraftListViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchPolicyDraftListView> get serializer =>
      _$ResearchPolicyDraftListViewSerializer();
}

class _$ResearchPolicyDraftListViewSerializer
    implements PrimitiveSerializer<ResearchPolicyDraftListView> {
  @override
  final Iterable<Type> types = const [
    ResearchPolicyDraftListView,
    _$ResearchPolicyDraftListView
  ];

  @override
  final String wireName = r'ResearchPolicyDraftListView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchPolicyDraftListView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'scheduled';
    yield object.scheduled == null
        ? null
        : serializers.serialize(
            object.scheduled,
            specifiedType:
                const FullType.nullable(ScheduledResearchPublication),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(ResearchPolicyDraftListViewPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(ResearchPolicyDraftView)]),
    );
    yield r'head_id';
    yield object.headId == null
        ? null
        : serializers.serialize(
            object.headId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'next_before_revision';
    yield object.nextBeforeRevision == null
        ? null
        : serializers.serialize(
            object.nextBeforeRevision,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchPolicyDraftListView object, {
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
    required ResearchPolicyDraftListViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'scheduled':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType.nullable(ScheduledResearchPublication),
          ) as ScheduledResearchPublication?;
          if (valueDes == null) continue;
          result.scheduled.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ResearchPolicyDraftListViewPaginationEnum),
          ) as ResearchPolicyDraftListViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(ResearchPolicyDraftView)]),
          ) as BuiltList<ResearchPolicyDraftView>;
          result.items.replace(valueDes);
          break;
        case r'head_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.headId = valueDes;
          break;
        case r'next_before_revision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.nextBeforeRevision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchPolicyDraftListView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchPolicyDraftListViewBuilder();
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

class ResearchPolicyDraftListViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ResearchPolicyDraftListViewPaginationEnum LIVE_KEYSET =
      _$researchPolicyDraftListViewPaginationEnum_LIVE_KEYSET;

  static Serializer<ResearchPolicyDraftListViewPaginationEnum> get serializer =>
      _$researchPolicyDraftListViewPaginationEnumSerializer;

  const ResearchPolicyDraftListViewPaginationEnum._(String name) : super(name);

  static BuiltSet<ResearchPolicyDraftListViewPaginationEnum> get values =>
      _$researchPolicyDraftListViewPaginationEnumValues;
  static ResearchPolicyDraftListViewPaginationEnum valueOf(String name) =>
      _$researchPolicyDraftListViewPaginationEnumValueOf(name);
}
