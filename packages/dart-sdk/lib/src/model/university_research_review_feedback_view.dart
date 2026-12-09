//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_research_review_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_review_feedback_view.g.dart';

/// UniversityResearchReviewFeedbackView
///
/// Properties:
/// * [review]
/// * [audience]
/// * [reasons]
/// * [appealState]
@BuiltValue()
abstract class UniversityResearchReviewFeedbackView
    implements
        Built<
          UniversityResearchReviewFeedbackView,
          UniversityResearchReviewFeedbackViewBuilder
        > {
  @BuiltValueField(wireName: r'review')
  UniversityResearchReviewView get review;

  @BuiltValueField(wireName: r'audience')
  UniversityResearchReviewFeedbackViewAudienceEnum get audience;
  // enum audienceEnum {  student_self,  supervisor_assigned,  registrar_scope,  };

  @BuiltValueField(wireName: r'reasons')
  BuiltList<String> get reasons;

  @BuiltValueField(wireName: r'appeal_state')
  String get appealState;

  UniversityResearchReviewFeedbackView._();

  factory UniversityResearchReviewFeedbackView([
    void updates(UniversityResearchReviewFeedbackViewBuilder b),
  ]) = _$UniversityResearchReviewFeedbackView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchReviewFeedbackViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchReviewFeedbackView> get serializer =>
      _$UniversityResearchReviewFeedbackViewSerializer();
}

class _$UniversityResearchReviewFeedbackViewSerializer
    implements PrimitiveSerializer<UniversityResearchReviewFeedbackView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchReviewFeedbackView,
    _$UniversityResearchReviewFeedbackView,
  ];

  @override
  final String wireName = r'UniversityResearchReviewFeedbackView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchReviewFeedbackView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'review';
    yield serializers.serialize(
      object.review,
      specifiedType: const FullType(UniversityResearchReviewView),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(
        UniversityResearchReviewFeedbackViewAudienceEnum,
      ),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'appeal_state';
    yield serializers.serialize(
      object.appealState,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchReviewFeedbackView object, {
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
    required UniversityResearchReviewFeedbackViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'review':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(UniversityResearchReviewView),
                  )
                  as UniversityResearchReviewView;
          result.review.replace(valueDes);
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityResearchReviewFeedbackViewAudienceEnum,
                    ),
                  )
                  as UniversityResearchReviewFeedbackViewAudienceEnum;
          result.audience = valueDes;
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
        case r'appeal_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealState = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchReviewFeedbackView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchReviewFeedbackViewBuilder();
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

class UniversityResearchReviewFeedbackViewAudienceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'student_self')
  static const UniversityResearchReviewFeedbackViewAudienceEnum studentSelf =
      _$universityResearchReviewFeedbackViewAudienceEnum_studentSelf;
  @BuiltValueEnumConst(wireName: r'supervisor_assigned')
  static const UniversityResearchReviewFeedbackViewAudienceEnum
  supervisorAssigned =
      _$universityResearchReviewFeedbackViewAudienceEnum_supervisorAssigned;
  @BuiltValueEnumConst(wireName: r'registrar_scope')
  static const UniversityResearchReviewFeedbackViewAudienceEnum registrarScope =
      _$universityResearchReviewFeedbackViewAudienceEnum_registrarScope;

  static Serializer<UniversityResearchReviewFeedbackViewAudienceEnum>
  get serializer =>
      _$universityResearchReviewFeedbackViewAudienceEnumSerializer;

  const UniversityResearchReviewFeedbackViewAudienceEnum._(String name)
    : super(name);

  static BuiltSet<UniversityResearchReviewFeedbackViewAudienceEnum>
  get values => _$universityResearchReviewFeedbackViewAudienceEnumValues;
  static UniversityResearchReviewFeedbackViewAudienceEnum valueOf(
    String name,
  ) => _$universityResearchReviewFeedbackViewAudienceEnumValueOf(name);
}
