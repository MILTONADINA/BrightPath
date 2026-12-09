//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_tertiary_prerequisite_decision_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_prerequisite_evaluation_view.g.dart';

/// UniversityTertiaryPrerequisiteEvaluationView
///
/// Properties:
/// * [status]
/// * [decisionId]
/// * [courseKey]
/// * [courseVersion]
/// * [outcome]
/// * [catalogueVersion]
/// * [liveCatalogueVersion]
/// * [decisions]
@BuiltValue()
abstract class UniversityTertiaryPrerequisiteEvaluationView
    implements
        Built<
          UniversityTertiaryPrerequisiteEvaluationView,
          UniversityTertiaryPrerequisiteEvaluationViewBuilder
        > {
  @BuiltValueField(wireName: r'status')
  UniversityTertiaryPrerequisiteEvaluationViewStatusEnum get status;
  // enum statusEnum {  evaluated,  replayed,  };

  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  @BuiltValueField(wireName: r'course_key')
  String get courseKey;

  @BuiltValueField(wireName: r'course_version')
  int get courseVersion;

  @BuiltValueField(wireName: r'outcome')
  UniversityTertiaryPrerequisiteEvaluationViewOutcomeEnum get outcome;
  // enum outcomeEnum {  met,  unmet,  waived,  appeal_required,  stale_catalogue,  };

  @BuiltValueField(wireName: r'catalogue_version')
  int get catalogueVersion;

  @BuiltValueField(wireName: r'live_catalogue_version')
  int get liveCatalogueVersion;

  @BuiltValueField(wireName: r'decisions')
  BuiltList<UniversityTertiaryPrerequisiteDecisionView> get decisions;

  UniversityTertiaryPrerequisiteEvaluationView._();

  factory UniversityTertiaryPrerequisiteEvaluationView([
    void updates(UniversityTertiaryPrerequisiteEvaluationViewBuilder b),
  ]) = _$UniversityTertiaryPrerequisiteEvaluationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    UniversityTertiaryPrerequisiteEvaluationViewBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryPrerequisiteEvaluationView>
  get serializer => _$UniversityTertiaryPrerequisiteEvaluationViewSerializer();
}

class _$UniversityTertiaryPrerequisiteEvaluationViewSerializer
    implements
        PrimitiveSerializer<UniversityTertiaryPrerequisiteEvaluationView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryPrerequisiteEvaluationView,
    _$UniversityTertiaryPrerequisiteEvaluationView,
  ];

  @override
  final String wireName = r'UniversityTertiaryPrerequisiteEvaluationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryPrerequisiteEvaluationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        UniversityTertiaryPrerequisiteEvaluationViewStatusEnum,
      ),
    );
    yield r'decision_id';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
    yield r'course_key';
    yield serializers.serialize(
      object.courseKey,
      specifiedType: const FullType(String),
    );
    yield r'course_version';
    yield serializers.serialize(
      object.courseVersion,
      specifiedType: const FullType(int),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        UniversityTertiaryPrerequisiteEvaluationViewOutcomeEnum,
      ),
    );
    yield r'catalogue_version';
    yield serializers.serialize(
      object.catalogueVersion,
      specifiedType: const FullType(int),
    );
    yield r'live_catalogue_version';
    yield serializers.serialize(
      object.liveCatalogueVersion,
      specifiedType: const FullType(int),
    );
    yield r'decisions';
    yield serializers.serialize(
      object.decisions,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityTertiaryPrerequisiteDecisionView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryPrerequisiteEvaluationView object, {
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
    required UniversityTertiaryPrerequisiteEvaluationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryPrerequisiteEvaluationViewStatusEnum,
                    ),
                  )
                  as UniversityTertiaryPrerequisiteEvaluationViewStatusEnum;
          result.status = valueDes;
          break;
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionId = valueDes;
          break;
        case r'course_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseKey = valueDes;
          break;
        case r'course_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.courseVersion = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryPrerequisiteEvaluationViewOutcomeEnum,
                    ),
                  )
                  as UniversityTertiaryPrerequisiteEvaluationViewOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'catalogue_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.catalogueVersion = valueDes;
          break;
        case r'live_catalogue_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.liveCatalogueVersion = valueDes;
          break;
        case r'decisions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityTertiaryPrerequisiteDecisionView),
                    ]),
                  )
                  as BuiltList<UniversityTertiaryPrerequisiteDecisionView>;
          result.decisions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryPrerequisiteEvaluationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryPrerequisiteEvaluationViewBuilder();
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

class UniversityTertiaryPrerequisiteEvaluationViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'evaluated')
  static const UniversityTertiaryPrerequisiteEvaluationViewStatusEnum
  evaluated =
      _$universityTertiaryPrerequisiteEvaluationViewStatusEnum_evaluated;
  @BuiltValueEnumConst(wireName: r'replayed')
  static const UniversityTertiaryPrerequisiteEvaluationViewStatusEnum replayed =
      _$universityTertiaryPrerequisiteEvaluationViewStatusEnum_replayed;

  static Serializer<UniversityTertiaryPrerequisiteEvaluationViewStatusEnum>
  get serializer =>
      _$universityTertiaryPrerequisiteEvaluationViewStatusEnumSerializer;

  const UniversityTertiaryPrerequisiteEvaluationViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryPrerequisiteEvaluationViewStatusEnum>
  get values => _$universityTertiaryPrerequisiteEvaluationViewStatusEnumValues;
  static UniversityTertiaryPrerequisiteEvaluationViewStatusEnum valueOf(
    String name,
  ) => _$universityTertiaryPrerequisiteEvaluationViewStatusEnumValueOf(name);
}

class UniversityTertiaryPrerequisiteEvaluationViewOutcomeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'met')
  static const UniversityTertiaryPrerequisiteEvaluationViewOutcomeEnum met =
      _$universityTertiaryPrerequisiteEvaluationViewOutcomeEnum_met;
  @BuiltValueEnumConst(wireName: r'unmet')
  static const UniversityTertiaryPrerequisiteEvaluationViewOutcomeEnum unmet =
      _$universityTertiaryPrerequisiteEvaluationViewOutcomeEnum_unmet;
  @BuiltValueEnumConst(wireName: r'waived')
  static const UniversityTertiaryPrerequisiteEvaluationViewOutcomeEnum waived =
      _$universityTertiaryPrerequisiteEvaluationViewOutcomeEnum_waived;
  @BuiltValueEnumConst(wireName: r'appeal_required')
  static const UniversityTertiaryPrerequisiteEvaluationViewOutcomeEnum
  appealRequired =
      _$universityTertiaryPrerequisiteEvaluationViewOutcomeEnum_appealRequired;
  @BuiltValueEnumConst(wireName: r'stale_catalogue')
  static const UniversityTertiaryPrerequisiteEvaluationViewOutcomeEnum
  staleCatalogue =
      _$universityTertiaryPrerequisiteEvaluationViewOutcomeEnum_staleCatalogue;

  static Serializer<UniversityTertiaryPrerequisiteEvaluationViewOutcomeEnum>
  get serializer =>
      _$universityTertiaryPrerequisiteEvaluationViewOutcomeEnumSerializer;

  const UniversityTertiaryPrerequisiteEvaluationViewOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryPrerequisiteEvaluationViewOutcomeEnum>
  get values => _$universityTertiaryPrerequisiteEvaluationViewOutcomeEnumValues;
  static UniversityTertiaryPrerequisiteEvaluationViewOutcomeEnum valueOf(
    String name,
  ) => _$universityTertiaryPrerequisiteEvaluationViewOutcomeEnumValueOf(name);
}
