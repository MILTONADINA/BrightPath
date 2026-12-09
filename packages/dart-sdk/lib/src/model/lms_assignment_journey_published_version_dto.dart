//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_published_version_dto.g.dart';

/// LmsAssignmentJourneyPublishedVersionDto
///
/// Properties:
/// * [assignmentId]
/// * [publicationId]
/// * [versionId]
/// * [versionNo]
/// * [title]
/// * [instructions]
/// * [maxScore] - Exact decimal string
/// * [dueAt]
/// * [resourceRefs] - Stored resource references (JSON array)
/// * [publishedAt]
@BuiltValue()
abstract class LmsAssignmentJourneyPublishedVersionDto
    implements
        Built<
          LmsAssignmentJourneyPublishedVersionDto,
          LmsAssignmentJourneyPublishedVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'assignmentId')
  String get assignmentId;

  @BuiltValueField(wireName: r'publicationId')
  String get publicationId;

  @BuiltValueField(wireName: r'versionId')
  String get versionId;

  @BuiltValueField(wireName: r'versionNo')
  int get versionNo;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'instructions')
  String? get instructions;

  /// Exact decimal string
  @BuiltValueField(wireName: r'maxScore')
  String get maxScore;

  @BuiltValueField(wireName: r'dueAt')
  DateTime? get dueAt;

  /// Stored resource references (JSON array)
  @BuiltValueField(wireName: r'resourceRefs')
  BuiltList<BuiltMap<String, JsonObject?>> get resourceRefs;

  @BuiltValueField(wireName: r'publishedAt')
  DateTime get publishedAt;

  LmsAssignmentJourneyPublishedVersionDto._();

  factory LmsAssignmentJourneyPublishedVersionDto([
    void updates(LmsAssignmentJourneyPublishedVersionDtoBuilder b),
  ]) = _$LmsAssignmentJourneyPublishedVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyPublishedVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyPublishedVersionDto> get serializer =>
      _$LmsAssignmentJourneyPublishedVersionDtoSerializer();
}

class _$LmsAssignmentJourneyPublishedVersionDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyPublishedVersionDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyPublishedVersionDto,
    _$LmsAssignmentJourneyPublishedVersionDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyPublishedVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyPublishedVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assignmentId';
    yield serializers.serialize(
      object.assignmentId,
      specifiedType: const FullType(String),
    );
    yield r'publicationId';
    yield serializers.serialize(
      object.publicationId,
      specifiedType: const FullType(String),
    );
    yield r'versionId';
    yield serializers.serialize(
      object.versionId,
      specifiedType: const FullType(String),
    );
    yield r'versionNo';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'instructions';
    yield object.instructions == null
        ? null
        : serializers.serialize(
            object.instructions,
            specifiedType: const FullType.nullable(String),
          );
    yield r'maxScore';
    yield serializers.serialize(
      object.maxScore,
      specifiedType: const FullType(String),
    );
    yield r'dueAt';
    yield object.dueAt == null
        ? null
        : serializers.serialize(
            object.dueAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'resourceRefs';
    yield serializers.serialize(
      object.resourceRefs,
      specifiedType: const FullType(BuiltList, [
        FullType(BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
      ]),
    );
    yield r'publishedAt';
    yield serializers.serialize(
      object.publishedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyPublishedVersionDto object, {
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
    required LmsAssignmentJourneyPublishedVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assignmentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignmentId = valueDes;
          break;
        case r'publicationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publicationId = valueDes;
          break;
        case r'versionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.versionId = valueDes;
          break;
        case r'versionNo':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'instructions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.instructions = valueDes;
          break;
        case r'maxScore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.maxScore = valueDes;
          break;
        case r'dueAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.dueAt = valueDes;
          break;
        case r'resourceRefs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BuiltMap, [
                        FullType(String),
                        FullType.nullable(JsonObject),
                      ]),
                    ]),
                  )
                  as BuiltList<BuiltMap<String, JsonObject?>>;
          result.resourceRefs.replace(valueDes);
          break;
        case r'publishedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.publishedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyPublishedVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyPublishedVersionDtoBuilder();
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
