//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_defence_view.g.dart';

/// UniversityResearchDefenceView
///
/// Properties:
/// * [id]
/// * [projectId]
/// * [defenceIntervalId]
/// * [attendance]
/// * [vocabularyVersion]
/// * [createdAt]
@BuiltValue()
abstract class UniversityResearchDefenceView
    implements
        Built<
          UniversityResearchDefenceView,
          UniversityResearchDefenceViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'project_id')
  String get projectId;

  @BuiltValueField(wireName: r'defence_interval_id')
  String get defenceIntervalId;

  @BuiltValueField(wireName: r'attendance')
  String get attendance;

  @BuiltValueField(wireName: r'vocabulary_version')
  String get vocabularyVersion;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityResearchDefenceView._();

  factory UniversityResearchDefenceView([
    void updates(UniversityResearchDefenceViewBuilder b),
  ]) = _$UniversityResearchDefenceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchDefenceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchDefenceView> get serializer =>
      _$UniversityResearchDefenceViewSerializer();
}

class _$UniversityResearchDefenceViewSerializer
    implements PrimitiveSerializer<UniversityResearchDefenceView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchDefenceView,
    _$UniversityResearchDefenceView,
  ];

  @override
  final String wireName = r'UniversityResearchDefenceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchDefenceView object, {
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
    yield r'defence_interval_id';
    yield serializers.serialize(
      object.defenceIntervalId,
      specifiedType: const FullType(String),
    );
    yield r'attendance';
    yield serializers.serialize(
      object.attendance,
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
    UniversityResearchDefenceView object, {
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
    required UniversityResearchDefenceViewBuilder result,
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
        case r'defence_interval_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.defenceIntervalId = valueDes;
          break;
        case r'attendance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attendance = valueDes;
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
  UniversityResearchDefenceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchDefenceViewBuilder();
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
