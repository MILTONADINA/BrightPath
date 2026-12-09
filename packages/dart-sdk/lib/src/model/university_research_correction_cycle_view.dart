//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_correction_cycle_view.g.dart';

/// UniversityResearchCorrectionCycleView
///
/// Properties:
/// * [id]
/// * [projectId]
/// * [baseVersion]
/// * [resubmittedVersion]
/// * [createdAt]
@BuiltValue()
abstract class UniversityResearchCorrectionCycleView
    implements
        Built<
          UniversityResearchCorrectionCycleView,
          UniversityResearchCorrectionCycleViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'project_id')
  String get projectId;

  @BuiltValueField(wireName: r'base_version')
  int get baseVersion;

  @BuiltValueField(wireName: r'resubmitted_version')
  int get resubmittedVersion;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityResearchCorrectionCycleView._();

  factory UniversityResearchCorrectionCycleView([
    void updates(UniversityResearchCorrectionCycleViewBuilder b),
  ]) = _$UniversityResearchCorrectionCycleView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchCorrectionCycleViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchCorrectionCycleView> get serializer =>
      _$UniversityResearchCorrectionCycleViewSerializer();
}

class _$UniversityResearchCorrectionCycleViewSerializer
    implements PrimitiveSerializer<UniversityResearchCorrectionCycleView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchCorrectionCycleView,
    _$UniversityResearchCorrectionCycleView,
  ];

  @override
  final String wireName = r'UniversityResearchCorrectionCycleView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchCorrectionCycleView object, {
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
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(int),
    );
    yield r'resubmitted_version';
    yield serializers.serialize(
      object.resubmittedVersion,
      specifiedType: const FullType(int),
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
    UniversityResearchCorrectionCycleView object, {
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
    required UniversityResearchCorrectionCycleViewBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.baseVersion = valueDes;
          break;
        case r'resubmitted_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.resubmittedVersion = valueDes;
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
  UniversityResearchCorrectionCycleView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchCorrectionCycleViewBuilder();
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
