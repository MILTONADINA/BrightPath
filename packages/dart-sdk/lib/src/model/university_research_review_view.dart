//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_review_view.g.dart';

/// UniversityResearchReviewView
///
/// Properties:
/// * [id]
/// * [projectId]
/// * [examinedVersion]
/// * [decision]
/// * [appealState]
/// * [feedbackAudiences]
/// * [createdAt]
@BuiltValue()
abstract class UniversityResearchReviewView
    implements
        Built<
          UniversityResearchReviewView,
          UniversityResearchReviewViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'project_id')
  String get projectId;

  @BuiltValueField(wireName: r'examined_version')
  int get examinedVersion;

  @BuiltValueField(wireName: r'decision')
  String get decision;

  @BuiltValueField(wireName: r'appeal_state')
  String get appealState;

  @BuiltValueField(wireName: r'feedback_audiences')
  BuiltList<String> get feedbackAudiences;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityResearchReviewView._();

  factory UniversityResearchReviewView([
    void updates(UniversityResearchReviewViewBuilder b),
  ]) = _$UniversityResearchReviewView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchReviewViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchReviewView> get serializer =>
      _$UniversityResearchReviewViewSerializer();
}

class _$UniversityResearchReviewViewSerializer
    implements PrimitiveSerializer<UniversityResearchReviewView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchReviewView,
    _$UniversityResearchReviewView,
  ];

  @override
  final String wireName = r'UniversityResearchReviewView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchReviewView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'project_id';
    yield serializers.serialize(
      object.projectId,
      specifiedType: const FullType(String),
    );
    yield r'examined_version';
    yield serializers.serialize(
      object.examinedVersion,
      specifiedType: const FullType(int),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(String),
    );
    yield r'appeal_state';
    yield serializers.serialize(
      object.appealState,
      specifiedType: const FullType(String),
    );
    yield r'feedback_audiences';
    yield serializers.serialize(
      object.feedbackAudiences,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchReviewView object, {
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
    required UniversityResearchReviewViewBuilder result,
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
        case r'project_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.projectId = valueDes;
          break;
        case r'examined_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.examinedVersion = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decision = valueDes;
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
        case r'feedback_audiences':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.feedbackAudiences.replace(valueDes);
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchReviewView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchReviewViewBuilder();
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
