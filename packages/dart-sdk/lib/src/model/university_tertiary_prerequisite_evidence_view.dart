//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_prerequisite_evidence_view.g.dart';

/// UniversityTertiaryPrerequisiteEvidenceView
///
/// Properties:
/// * [courseCode]
/// * [achievementVersion]
/// * [transferEquivalencyId]
@BuiltValue()
abstract class UniversityTertiaryPrerequisiteEvidenceView
    implements
        Built<
          UniversityTertiaryPrerequisiteEvidenceView,
          UniversityTertiaryPrerequisiteEvidenceViewBuilder
        > {
  @BuiltValueField(wireName: r'courseCode')
  String get courseCode;

  @BuiltValueField(wireName: r'achievementVersion')
  int get achievementVersion;

  @BuiltValueField(wireName: r'transferEquivalencyId')
  String? get transferEquivalencyId;

  UniversityTertiaryPrerequisiteEvidenceView._();

  factory UniversityTertiaryPrerequisiteEvidenceView([
    void updates(UniversityTertiaryPrerequisiteEvidenceViewBuilder b),
  ]) = _$UniversityTertiaryPrerequisiteEvidenceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryPrerequisiteEvidenceViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryPrerequisiteEvidenceView>
  get serializer => _$UniversityTertiaryPrerequisiteEvidenceViewSerializer();
}

class _$UniversityTertiaryPrerequisiteEvidenceViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryPrerequisiteEvidenceView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryPrerequisiteEvidenceView,
    _$UniversityTertiaryPrerequisiteEvidenceView,
  ];

  @override
  final String wireName = r'UniversityTertiaryPrerequisiteEvidenceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryPrerequisiteEvidenceView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'courseCode';
    yield serializers.serialize(
      object.courseCode,
      specifiedType: const FullType(String),
    );
    yield r'achievementVersion';
    yield serializers.serialize(
      object.achievementVersion,
      specifiedType: const FullType(int),
    );
    if (object.transferEquivalencyId != null) {
      yield r'transferEquivalencyId';
      yield serializers.serialize(
        object.transferEquivalencyId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryPrerequisiteEvidenceView object, {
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
    required UniversityTertiaryPrerequisiteEvidenceViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'courseCode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseCode = valueDes;
          break;
        case r'achievementVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.achievementVersion = valueDes;
          break;
        case r'transferEquivalencyId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.transferEquivalencyId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryPrerequisiteEvidenceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryPrerequisiteEvidenceViewBuilder();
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
