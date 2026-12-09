//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_research_review_correction_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_review_correction_page_view.g.dart';

/// UniversityResearchReviewCorrectionPageView
///
/// Properties:
/// * [items]
/// * [limit]
/// * [offset]
@BuiltValue()
abstract class UniversityResearchReviewCorrectionPageView
    implements
        Built<
          UniversityResearchReviewCorrectionPageView,
          UniversityResearchReviewCorrectionPageViewBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<UniversityResearchReviewCorrectionView> get items;

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'offset')
  int get offset;

  UniversityResearchReviewCorrectionPageView._();

  factory UniversityResearchReviewCorrectionPageView([
    void updates(UniversityResearchReviewCorrectionPageViewBuilder b),
  ]) = _$UniversityResearchReviewCorrectionPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchReviewCorrectionPageViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchReviewCorrectionPageView>
  get serializer => _$UniversityResearchReviewCorrectionPageViewSerializer();
}

class _$UniversityResearchReviewCorrectionPageViewSerializer
    implements PrimitiveSerializer<UniversityResearchReviewCorrectionPageView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchReviewCorrectionPageView,
    _$UniversityResearchReviewCorrectionPageView,
  ];

  @override
  final String wireName = r'UniversityResearchReviewCorrectionPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchReviewCorrectionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityResearchReviewCorrectionView),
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
    UniversityResearchReviewCorrectionPageView object, {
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
    required UniversityResearchReviewCorrectionPageViewBuilder result,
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
                      FullType(UniversityResearchReviewCorrectionView),
                    ]),
                  )
                  as BuiltList<UniversityResearchReviewCorrectionView>;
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
  UniversityResearchReviewCorrectionPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchReviewCorrectionPageViewBuilder();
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
