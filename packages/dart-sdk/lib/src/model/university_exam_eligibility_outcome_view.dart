//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_exam_eligibility_restriction_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_eligibility_outcome_view.g.dart';

/// UniversityExamEligibilityOutcomeView
///
/// Properties:
/// * [eligibility]
/// * [policyVersion]
/// * [referencedDecisions]
/// * [restrictions]
@BuiltValue()
abstract class UniversityExamEligibilityOutcomeView
    implements
        Built<
          UniversityExamEligibilityOutcomeView,
          UniversityExamEligibilityOutcomeViewBuilder
        > {
  @BuiltValueField(wireName: r'eligibility')
  UniversityExamEligibilityOutcomeViewEligibilityEnum get eligibility;
  // enum eligibilityEnum {  eligible,  restricted,  };

  @BuiltValueField(wireName: r'policy_version')
  int get policyVersion;

  @BuiltValueField(wireName: r'referenced_decisions')
  BuiltList<String> get referencedDecisions;

  @BuiltValueField(wireName: r'restrictions')
  BuiltList<UniversityExamEligibilityRestrictionView> get restrictions;

  UniversityExamEligibilityOutcomeView._();

  factory UniversityExamEligibilityOutcomeView([
    void updates(UniversityExamEligibilityOutcomeViewBuilder b),
  ]) = _$UniversityExamEligibilityOutcomeView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamEligibilityOutcomeViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamEligibilityOutcomeView> get serializer =>
      _$UniversityExamEligibilityOutcomeViewSerializer();
}

class _$UniversityExamEligibilityOutcomeViewSerializer
    implements PrimitiveSerializer<UniversityExamEligibilityOutcomeView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamEligibilityOutcomeView,
    _$UniversityExamEligibilityOutcomeView,
  ];

  @override
  final String wireName = r'UniversityExamEligibilityOutcomeView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamEligibilityOutcomeView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'eligibility';
    yield serializers.serialize(
      object.eligibility,
      specifiedType: const FullType(
        UniversityExamEligibilityOutcomeViewEligibilityEnum,
      ),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(int),
    );
    yield r'referenced_decisions';
    yield serializers.serialize(
      object.referencedDecisions,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'restrictions';
    yield serializers.serialize(
      object.restrictions,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityExamEligibilityRestrictionView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamEligibilityOutcomeView object, {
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
    required UniversityExamEligibilityOutcomeViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'eligibility':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamEligibilityOutcomeViewEligibilityEnum,
                    ),
                  )
                  as UniversityExamEligibilityOutcomeViewEligibilityEnum;
          result.eligibility = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.policyVersion = valueDes;
          break;
        case r'referenced_decisions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.referencedDecisions.replace(valueDes);
          break;
        case r'restrictions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityExamEligibilityRestrictionView),
                    ]),
                  )
                  as BuiltList<UniversityExamEligibilityRestrictionView>;
          result.restrictions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamEligibilityOutcomeView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamEligibilityOutcomeViewBuilder();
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

class UniversityExamEligibilityOutcomeViewEligibilityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'eligible')
  static const UniversityExamEligibilityOutcomeViewEligibilityEnum eligible =
      _$universityExamEligibilityOutcomeViewEligibilityEnum_eligible;
  @BuiltValueEnumConst(wireName: r'restricted')
  static const UniversityExamEligibilityOutcomeViewEligibilityEnum restricted =
      _$universityExamEligibilityOutcomeViewEligibilityEnum_restricted;

  static Serializer<UniversityExamEligibilityOutcomeViewEligibilityEnum>
  get serializer =>
      _$universityExamEligibilityOutcomeViewEligibilityEnumSerializer;

  const UniversityExamEligibilityOutcomeViewEligibilityEnum._(String name)
    : super(name);

  static BuiltSet<UniversityExamEligibilityOutcomeViewEligibilityEnum>
  get values => _$universityExamEligibilityOutcomeViewEligibilityEnumValues;
  static UniversityExamEligibilityOutcomeViewEligibilityEnum valueOf(
    String name,
  ) => _$universityExamEligibilityOutcomeViewEligibilityEnumValueOf(name);
}
