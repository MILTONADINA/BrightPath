//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_draft_view.g.dart';

/// UniversityResearchDraftView
///
/// Properties:
/// * [id]
/// * [projectId]
/// * [version]
/// * [parentVersion]
/// * [contentDigest]
/// * [quarantineState]
/// * [classification]
/// * [retentionDays]
@BuiltValue()
abstract class UniversityResearchDraftView
    implements
        Built<UniversityResearchDraftView, UniversityResearchDraftViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'project_id')
  String get projectId;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'parent_version')
  int? get parentVersion;

  @BuiltValueField(wireName: r'content_digest')
  String get contentDigest;

  @BuiltValueField(wireName: r'quarantine_state')
  String get quarantineState;

  @BuiltValueField(wireName: r'classification')
  String get classification;

  @BuiltValueField(wireName: r'retention_days')
  int get retentionDays;

  UniversityResearchDraftView._();

  factory UniversityResearchDraftView([
    void updates(UniversityResearchDraftViewBuilder b),
  ]) = _$UniversityResearchDraftView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchDraftViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchDraftView> get serializer =>
      _$UniversityResearchDraftViewSerializer();
}

class _$UniversityResearchDraftViewSerializer
    implements PrimitiveSerializer<UniversityResearchDraftView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchDraftView,
    _$UniversityResearchDraftView,
  ];

  @override
  final String wireName = r'UniversityResearchDraftView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchDraftView object, {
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
    yield r'parent_version';
    yield object.parentVersion == null
        ? null
        : serializers.serialize(
            object.parentVersion,
            specifiedType: const FullType.nullable(int),
          );
    yield r'content_digest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
    yield r'quarantine_state';
    yield serializers.serialize(
      object.quarantineState,
      specifiedType: const FullType(String),
    );
    yield r'classification';
    yield serializers.serialize(
      object.classification,
      specifiedType: const FullType(String),
    );
    yield r'retention_days';
    yield serializers.serialize(
      object.retentionDays,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchDraftView object, {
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
    required UniversityResearchDraftViewBuilder result,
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
        case r'parent_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.parentVersion = valueDes;
          break;
        case r'content_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        case r'quarantine_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quarantineState = valueDes;
          break;
        case r'classification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classification = valueDes;
          break;
        case r'retention_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.retentionDays = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchDraftView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchDraftViewBuilder();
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
