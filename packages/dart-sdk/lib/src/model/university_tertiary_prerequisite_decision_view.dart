//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_tertiary_prerequisite_evidence_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_prerequisite_decision_view.g.dart';

/// UniversityTertiaryPrerequisiteDecisionView
///
/// Properties:
/// * [courseKey]
/// * [outcome]
/// * [ruleVersion]
/// * [catalogueVersion]
/// * [evidence]
/// * [correction]
@BuiltValue()
abstract class UniversityTertiaryPrerequisiteDecisionView
    implements
        Built<
          UniversityTertiaryPrerequisiteDecisionView,
          UniversityTertiaryPrerequisiteDecisionViewBuilder
        > {
  @BuiltValueField(wireName: r'course_key')
  String get courseKey;

  @BuiltValueField(wireName: r'outcome')
  UniversityTertiaryPrerequisiteDecisionViewOutcomeEnum get outcome;
  // enum outcomeEnum {  met,  unmet,  waived,  appeal_required,  stale_catalogue,  };

  @BuiltValueField(wireName: r'ruleVersion')
  int get ruleVersion;

  @BuiltValueField(wireName: r'catalogueVersion')
  int get catalogueVersion;

  @BuiltValueField(wireName: r'evidence')
  BuiltList<UniversityTertiaryPrerequisiteEvidenceView> get evidence;

  @BuiltValueField(wireName: r'correction')
  String get correction;

  UniversityTertiaryPrerequisiteDecisionView._();

  factory UniversityTertiaryPrerequisiteDecisionView([
    void updates(UniversityTertiaryPrerequisiteDecisionViewBuilder b),
  ]) = _$UniversityTertiaryPrerequisiteDecisionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryPrerequisiteDecisionViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryPrerequisiteDecisionView>
  get serializer => _$UniversityTertiaryPrerequisiteDecisionViewSerializer();
}

class _$UniversityTertiaryPrerequisiteDecisionViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryPrerequisiteDecisionView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryPrerequisiteDecisionView,
    _$UniversityTertiaryPrerequisiteDecisionView,
  ];

  @override
  final String wireName = r'UniversityTertiaryPrerequisiteDecisionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryPrerequisiteDecisionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'course_key';
    yield serializers.serialize(
      object.courseKey,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        UniversityTertiaryPrerequisiteDecisionViewOutcomeEnum,
      ),
    );
    yield r'ruleVersion';
    yield serializers.serialize(
      object.ruleVersion,
      specifiedType: const FullType(int),
    );
    yield r'catalogueVersion';
    yield serializers.serialize(
      object.catalogueVersion,
      specifiedType: const FullType(int),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityTertiaryPrerequisiteEvidenceView),
      ]),
    );
    yield r'correction';
    yield serializers.serialize(
      object.correction,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryPrerequisiteDecisionView object, {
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
    required UniversityTertiaryPrerequisiteDecisionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'course_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseKey = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryPrerequisiteDecisionViewOutcomeEnum,
                    ),
                  )
                  as UniversityTertiaryPrerequisiteDecisionViewOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'ruleVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.ruleVersion = valueDes;
          break;
        case r'catalogueVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.catalogueVersion = valueDes;
          break;
        case r'evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityTertiaryPrerequisiteEvidenceView),
                    ]),
                  )
                  as BuiltList<UniversityTertiaryPrerequisiteEvidenceView>;
          result.evidence.replace(valueDes);
          break;
        case r'correction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correction = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryPrerequisiteDecisionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryPrerequisiteDecisionViewBuilder();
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

class UniversityTertiaryPrerequisiteDecisionViewOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'met')
  static const UniversityTertiaryPrerequisiteDecisionViewOutcomeEnum met =
      _$universityTertiaryPrerequisiteDecisionViewOutcomeEnum_met;
  @BuiltValueEnumConst(wireName: r'unmet')
  static const UniversityTertiaryPrerequisiteDecisionViewOutcomeEnum unmet =
      _$universityTertiaryPrerequisiteDecisionViewOutcomeEnum_unmet;
  @BuiltValueEnumConst(wireName: r'waived')
  static const UniversityTertiaryPrerequisiteDecisionViewOutcomeEnum waived =
      _$universityTertiaryPrerequisiteDecisionViewOutcomeEnum_waived;
  @BuiltValueEnumConst(wireName: r'appeal_required')
  static const UniversityTertiaryPrerequisiteDecisionViewOutcomeEnum
  appealRequired =
      _$universityTertiaryPrerequisiteDecisionViewOutcomeEnum_appealRequired;
  @BuiltValueEnumConst(wireName: r'stale_catalogue')
  static const UniversityTertiaryPrerequisiteDecisionViewOutcomeEnum
  staleCatalogue =
      _$universityTertiaryPrerequisiteDecisionViewOutcomeEnum_staleCatalogue;

  static Serializer<UniversityTertiaryPrerequisiteDecisionViewOutcomeEnum>
  get serializer =>
      _$universityTertiaryPrerequisiteDecisionViewOutcomeEnumSerializer;

  const UniversityTertiaryPrerequisiteDecisionViewOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryPrerequisiteDecisionViewOutcomeEnum>
  get values => _$universityTertiaryPrerequisiteDecisionViewOutcomeEnumValues;
  static UniversityTertiaryPrerequisiteDecisionViewOutcomeEnum valueOf(
    String name,
  ) => _$universityTertiaryPrerequisiteDecisionViewOutcomeEnumValueOf(name);
}
