//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_research_result_reason_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_result_view.g.dart';

/// UniversityResearchResultView
///
/// Properties:
/// * [id]
/// * [projectId]
/// * [version]
/// * [outcomeLabel]
/// * [reasons]
/// * [awardProjection]
/// * [issuedBy]
/// * [createdAt]
@BuiltValue()
abstract class UniversityResearchResultView
    implements
        Built<
          UniversityResearchResultView,
          UniversityResearchResultViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'project_id')
  String get projectId;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'outcome_label')
  String get outcomeLabel;

  @BuiltValueField(wireName: r'reasons')
  BuiltList<UniversityResearchResultReasonView> get reasons;

  @BuiltValueField(wireName: r'award_projection')
  String get awardProjection;

  @BuiltValueField(wireName: r'issued_by')
  String get issuedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityResearchResultView._();

  factory UniversityResearchResultView([
    void updates(UniversityResearchResultViewBuilder b),
  ]) = _$UniversityResearchResultView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchResultViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchResultView> get serializer =>
      _$UniversityResearchResultViewSerializer();
}

class _$UniversityResearchResultViewSerializer
    implements PrimitiveSerializer<UniversityResearchResultView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchResultView,
    _$UniversityResearchResultView,
  ];

  @override
  final String wireName = r'UniversityResearchResultView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchResultView object, {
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'outcome_label';
    yield serializers.serialize(
      object.outcomeLabel,
      specifiedType: const FullType(String),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityResearchResultReasonView),
      ]),
    );
    yield r'award_projection';
    yield serializers.serialize(
      object.awardProjection,
      specifiedType: const FullType(String),
    );
    yield r'issued_by';
    yield serializers.serialize(
      object.issuedBy,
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
    UniversityResearchResultView object, {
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
    required UniversityResearchResultViewBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'outcome_label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcomeLabel = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityResearchResultReasonView),
                    ]),
                  )
                  as BuiltList<UniversityResearchResultReasonView>;
          result.reasons.replace(valueDes);
          break;
        case r'award_projection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardProjection = valueDes;
          break;
        case r'issued_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuedBy = valueDes;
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
  UniversityResearchResultView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchResultViewBuilder();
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
