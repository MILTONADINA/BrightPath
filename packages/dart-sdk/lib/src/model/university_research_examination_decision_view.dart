//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_examination_decision_view.g.dart';

/// UniversityResearchExaminationDecisionView
///
/// Properties:
/// * [id]
/// * [projectId]
/// * [defenceRecordId]
/// * [label]
/// * [vocabularyVersion]
/// * [createdAt]
@BuiltValue()
abstract class UniversityResearchExaminationDecisionView
    implements
        Built<
          UniversityResearchExaminationDecisionView,
          UniversityResearchExaminationDecisionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'project_id')
  String get projectId;

  @BuiltValueField(wireName: r'defence_record_id')
  String get defenceRecordId;

  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'vocabulary_version')
  String get vocabularyVersion;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityResearchExaminationDecisionView._();

  factory UniversityResearchExaminationDecisionView([
    void updates(UniversityResearchExaminationDecisionViewBuilder b),
  ]) = _$UniversityResearchExaminationDecisionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchExaminationDecisionViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchExaminationDecisionView> get serializer =>
      _$UniversityResearchExaminationDecisionViewSerializer();
}

class _$UniversityResearchExaminationDecisionViewSerializer
    implements PrimitiveSerializer<UniversityResearchExaminationDecisionView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchExaminationDecisionView,
    _$UniversityResearchExaminationDecisionView,
  ];

  @override
  final String wireName = r'UniversityResearchExaminationDecisionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchExaminationDecisionView object, {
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
    yield r'defence_record_id';
    yield serializers.serialize(
      object.defenceRecordId,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'vocabulary_version';
    yield serializers.serialize(
      object.vocabularyVersion,
      specifiedType: const FullType(String),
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
    UniversityResearchExaminationDecisionView object, {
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
    required UniversityResearchExaminationDecisionViewBuilder result,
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
        case r'defence_record_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.defenceRecordId = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        case r'vocabulary_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.vocabularyVersion = valueDes;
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
  UniversityResearchExaminationDecisionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchExaminationDecisionViewBuilder();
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
