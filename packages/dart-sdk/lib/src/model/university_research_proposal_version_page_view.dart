//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_research_proposal_version_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_proposal_version_page_view.g.dart';

/// UniversityResearchProposalVersionPageView
///
/// Properties:
/// * [items]
/// * [limit]
/// * [offset]
@BuiltValue()
abstract class UniversityResearchProposalVersionPageView
    implements
        Built<
          UniversityResearchProposalVersionPageView,
          UniversityResearchProposalVersionPageViewBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<UniversityResearchProposalVersionView> get items;

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'offset')
  int get offset;

  UniversityResearchProposalVersionPageView._();

  factory UniversityResearchProposalVersionPageView([
    void updates(UniversityResearchProposalVersionPageViewBuilder b),
  ]) = _$UniversityResearchProposalVersionPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchProposalVersionPageViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchProposalVersionPageView> get serializer =>
      _$UniversityResearchProposalVersionPageViewSerializer();
}

class _$UniversityResearchProposalVersionPageViewSerializer
    implements PrimitiveSerializer<UniversityResearchProposalVersionPageView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchProposalVersionPageView,
    _$UniversityResearchProposalVersionPageView,
  ];

  @override
  final String wireName = r'UniversityResearchProposalVersionPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchProposalVersionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityResearchProposalVersionView),
      ]),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(int),
    );
    yield r'offset';
    yield serializers.serialize(
      object.offset,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchProposalVersionPageView object, {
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
    required UniversityResearchProposalVersionPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityResearchProposalVersionView),
                    ]),
                  )
                  as BuiltList<UniversityResearchProposalVersionView>;
          result.items.replace(valueDes);
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.limit = valueDes;
          break;
        case r'offset':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.offset = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchProposalVersionPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchProposalVersionPageViewBuilder();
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
