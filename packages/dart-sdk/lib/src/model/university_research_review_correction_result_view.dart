//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_research_review_correction_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_review_correction_result_view.g.dart';

/// UniversityResearchReviewCorrectionResultView
///
/// Properties:
/// * [correction]
/// * [originalDecision]
/// * [impliesCollection] - Always false
@BuiltValue()
abstract class UniversityResearchReviewCorrectionResultView
    implements
        Built<
          UniversityResearchReviewCorrectionResultView,
          UniversityResearchReviewCorrectionResultViewBuilder
        > {
  @BuiltValueField(wireName: r'correction')
  UniversityResearchReviewCorrectionView get correction;

  @BuiltValueField(wireName: r'original_decision')
  String get originalDecision;

  /// Always false
  @BuiltValueField(wireName: r'implies_collection')
  bool get impliesCollection;

  UniversityResearchReviewCorrectionResultView._();

  factory UniversityResearchReviewCorrectionResultView([
    void updates(UniversityResearchReviewCorrectionResultViewBuilder b),
  ]) = _$UniversityResearchReviewCorrectionResultView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    UniversityResearchReviewCorrectionResultViewBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchReviewCorrectionResultView>
  get serializer => _$UniversityResearchReviewCorrectionResultViewSerializer();
}

class _$UniversityResearchReviewCorrectionResultViewSerializer
    implements
        PrimitiveSerializer<UniversityResearchReviewCorrectionResultView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchReviewCorrectionResultView,
    _$UniversityResearchReviewCorrectionResultView,
  ];

  @override
  final String wireName = r'UniversityResearchReviewCorrectionResultView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchReviewCorrectionResultView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'correction';
    yield serializers.serialize(
      object.correction,
      specifiedType: const FullType(UniversityResearchReviewCorrectionView),
    );
    yield r'original_decision';
    yield serializers.serialize(
      object.originalDecision,
      specifiedType: const FullType(String),
    );
    yield r'implies_collection';
    yield serializers.serialize(
      object.impliesCollection,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchReviewCorrectionResultView object, {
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
    required UniversityResearchReviewCorrectionResultViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'correction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityResearchReviewCorrectionView,
                    ),
                  )
                  as UniversityResearchReviewCorrectionView;
          result.correction.replace(valueDes);
          break;
        case r'original_decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.originalDecision = valueDes;
          break;
        case r'implies_collection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.impliesCollection = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchReviewCorrectionResultView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchReviewCorrectionResultViewBuilder();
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
