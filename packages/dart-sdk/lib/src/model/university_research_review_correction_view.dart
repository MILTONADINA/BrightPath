//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_review_correction_view.g.dart';

/// UniversityResearchReviewCorrectionView
///
/// Properties:
/// * [id]
/// * [reviewId]
/// * [kind]
/// * [reasons]
/// * [createdAt]
/// * [impliesCollection] - Always false: a correction never grants collection
@BuiltValue()
abstract class UniversityResearchReviewCorrectionView
    implements
        Built<
          UniversityResearchReviewCorrectionView,
          UniversityResearchReviewCorrectionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'review_id')
  String get reviewId;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'reasons')
  BuiltList<String> get reasons;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// Always false: a correction never grants collection
  @BuiltValueField(wireName: r'implies_collection')
  bool get impliesCollection;

  UniversityResearchReviewCorrectionView._();

  factory UniversityResearchReviewCorrectionView([
    void updates(UniversityResearchReviewCorrectionViewBuilder b),
  ]) = _$UniversityResearchReviewCorrectionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchReviewCorrectionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchReviewCorrectionView> get serializer =>
      _$UniversityResearchReviewCorrectionViewSerializer();
}

class _$UniversityResearchReviewCorrectionViewSerializer
    implements PrimitiveSerializer<UniversityResearchReviewCorrectionView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchReviewCorrectionView,
    _$UniversityResearchReviewCorrectionView,
  ];

  @override
  final String wireName = r'UniversityResearchReviewCorrectionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchReviewCorrectionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'review_id';
    yield serializers.serialize(
      object.reviewId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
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
    UniversityResearchReviewCorrectionView object, {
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
    required UniversityResearchReviewCorrectionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'review_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reasons.replace(valueDes);
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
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
  UniversityResearchReviewCorrectionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchReviewCorrectionViewBuilder();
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
