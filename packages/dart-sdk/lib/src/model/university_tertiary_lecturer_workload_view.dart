//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_tertiary_lecturer_workload_item_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_lecturer_workload_view.g.dart';

/// UniversityTertiaryLecturerWorkloadView
///
/// Properties:
/// * [organizationId]
/// * [staffId]
/// * [ruleVersion]
/// * [sourceRuleVersions]
/// * [courseCount]
/// * [teachingCreditHundredths]
/// * [contactHundredths]
/// * [assignments]
@BuiltValue()
abstract class UniversityTertiaryLecturerWorkloadView
    implements
        Built<
          UniversityTertiaryLecturerWorkloadView,
          UniversityTertiaryLecturerWorkloadViewBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'rule_version')
  int get ruleVersion;

  @BuiltValueField(wireName: r'source_rule_versions')
  BuiltList<int> get sourceRuleVersions;

  @BuiltValueField(wireName: r'course_count')
  int get courseCount;

  @BuiltValueField(wireName: r'teaching_credit_hundredths')
  int get teachingCreditHundredths;

  @BuiltValueField(wireName: r'contact_hundredths')
  int get contactHundredths;

  @BuiltValueField(wireName: r'assignments')
  BuiltList<UniversityTertiaryLecturerWorkloadItemView> get assignments;

  UniversityTertiaryLecturerWorkloadView._();

  factory UniversityTertiaryLecturerWorkloadView([
    void updates(UniversityTertiaryLecturerWorkloadViewBuilder b),
  ]) = _$UniversityTertiaryLecturerWorkloadView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryLecturerWorkloadViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryLecturerWorkloadView> get serializer =>
      _$UniversityTertiaryLecturerWorkloadViewSerializer();
}

class _$UniversityTertiaryLecturerWorkloadViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryLecturerWorkloadView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryLecturerWorkloadView,
    _$UniversityTertiaryLecturerWorkloadView,
  ];

  @override
  final String wireName = r'UniversityTertiaryLecturerWorkloadView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryLecturerWorkloadView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'rule_version';
    yield serializers.serialize(
      object.ruleVersion,
      specifiedType: const FullType(int),
    );
    yield r'source_rule_versions';
    yield serializers.serialize(
      object.sourceRuleVersions,
      specifiedType: const FullType(BuiltList, [FullType(int)]),
    );
    yield r'course_count';
    yield serializers.serialize(
      object.courseCount,
      specifiedType: const FullType(int),
    );
    yield r'teaching_credit_hundredths';
    yield serializers.serialize(
      object.teachingCreditHundredths,
      specifiedType: const FullType(int),
    );
    yield r'contact_hundredths';
    yield serializers.serialize(
      object.contactHundredths,
      specifiedType: const FullType(int),
    );
    yield r'assignments';
    yield serializers.serialize(
      object.assignments,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityTertiaryLecturerWorkloadItemView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryLecturerWorkloadView object, {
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
    required UniversityTertiaryLecturerWorkloadViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'rule_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.ruleVersion = valueDes;
          break;
        case r'source_rule_versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [FullType(int)]),
                  )
                  as BuiltList<int>;
          result.sourceRuleVersions.replace(valueDes);
          break;
        case r'course_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.courseCount = valueDes;
          break;
        case r'teaching_credit_hundredths':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.teachingCreditHundredths = valueDes;
          break;
        case r'contact_hundredths':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.contactHundredths = valueDes;
          break;
        case r'assignments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityTertiaryLecturerWorkloadItemView),
                    ]),
                  )
                  as BuiltList<UniversityTertiaryLecturerWorkloadItemView>;
          result.assignments.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryLecturerWorkloadView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryLecturerWorkloadViewBuilder();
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
