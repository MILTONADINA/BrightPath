//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_forum_item_dto.g.dart';

/// LmsDiscussionForumItemDto
///
/// Properties:
/// * [id]
/// * [title]
/// * [description]
/// * [classId]
/// * [createdAt]
/// * [forumLocked] - Legacy forum-level lock flag (read-only). Thread locks are transitions; see the thread view.
/// * [courseId]
/// * [courseTitle]
/// * [viewerCapabilities]
@BuiltValue()
abstract class LmsDiscussionForumItemDto
    implements
        Built<LmsDiscussionForumItemDto, LmsDiscussionForumItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'class_id')
  String get classId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// Legacy forum-level lock flag (read-only). Thread locks are transitions; see the thread view.
  @BuiltValueField(wireName: r'forum_locked')
  bool get forumLocked;

  @BuiltValueField(wireName: r'course_id')
  JsonObject? get courseId;

  @BuiltValueField(wireName: r'course_title')
  String? get courseTitle;

  @BuiltValueField(wireName: r'viewer_capabilities')
  BuiltList<LmsDiscussionForumItemDtoViewerCapabilitiesEnum>
  get viewerCapabilities;
  // enum viewerCapabilitiesEnum {  lms.discussion.topic.draft,  lms.discussion.topic.publish,  lms.discussion.reply,  lms.discussion.read,  lms.discussion.moderation.read,  lms.discussion.report,  lms.discussion.quarantine,  lms.discussion.block,  lms.discussion.escalate,  lms.discussion.safeguarding.read,  lms.discussion.correct,  lms.discussion.appeal,  lms.discussion.pin,  lms.discussion.lock,  lms.discussion.reopen,  lms.discussion.endorse,  lms.discussion.retention.execute,  lms.unlocking.graph.write,  lms.unlocking.state.read,  lms.unlocking.override,  };

  LmsDiscussionForumItemDto._();

  factory LmsDiscussionForumItemDto([
    void updates(LmsDiscussionForumItemDtoBuilder b),
  ]) = _$LmsDiscussionForumItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionForumItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionForumItemDto> get serializer =>
      _$LmsDiscussionForumItemDtoSerializer();
}

class _$LmsDiscussionForumItemDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionForumItemDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionForumItemDto,
    _$LmsDiscussionForumItemDto,
  ];

  @override
  final String wireName = r'LmsDiscussionForumItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionForumItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'class_id';
    yield serializers.serialize(
      object.classId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'forum_locked';
    yield serializers.serialize(
      object.forumLocked,
      specifiedType: const FullType(bool),
    );
    yield r'course_id';
    yield object.courseId == null
        ? null
        : serializers.serialize(
            object.courseId,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'course_title';
    yield object.courseTitle == null
        ? null
        : serializers.serialize(
            object.courseTitle,
            specifiedType: const FullType.nullable(String),
          );
    yield r'viewer_capabilities';
    yield serializers.serialize(
      object.viewerCapabilities,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsDiscussionForumItemDtoViewerCapabilitiesEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionForumItemDto object, {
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
    required LmsDiscussionForumItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.title = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'class_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.classId = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'forum_locked':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.forumLocked = valueDes;
          break;
        case r'course_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.courseId = valueDes;
          break;
        case r'course_title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.courseTitle = valueDes;
          break;
        case r'viewer_capabilities':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(LmsDiscussionForumItemDtoViewerCapabilitiesEnum),
            ]),
          ) as BuiltList<LmsDiscussionForumItemDtoViewerCapabilitiesEnum>;
          result.viewerCapabilities.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionForumItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionForumItemDtoBuilder();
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

class LmsDiscussionForumItemDtoViewerCapabilitiesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'lms.discussion.topic.draft')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodTopicPeriodDraft =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodTopicPeriodDraft;
  @BuiltValueEnumConst(wireName: r'lms.discussion.topic.publish')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodTopicPeriodPublish =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodTopicPeriodPublish;
  @BuiltValueEnumConst(wireName: r'lms.discussion.reply')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodReply =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodReply;
  @BuiltValueEnumConst(wireName: r'lms.discussion.read')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodRead =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodRead;
  @BuiltValueEnumConst(wireName: r'lms.discussion.moderation.read')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodModerationPeriodRead =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodModerationPeriodRead;
  @BuiltValueEnumConst(wireName: r'lms.discussion.report')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodReport =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodReport;
  @BuiltValueEnumConst(wireName: r'lms.discussion.quarantine')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodQuarantine =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodQuarantine;
  @BuiltValueEnumConst(wireName: r'lms.discussion.block')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodBlock =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodBlock;
  @BuiltValueEnumConst(wireName: r'lms.discussion.escalate')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodEscalate =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodEscalate;
  @BuiltValueEnumConst(wireName: r'lms.discussion.safeguarding.read')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodSafeguardingPeriodRead =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodSafeguardingPeriodRead;
  @BuiltValueEnumConst(wireName: r'lms.discussion.correct')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodCorrect =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodCorrect;
  @BuiltValueEnumConst(wireName: r'lms.discussion.appeal')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodAppeal =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodAppeal;
  @BuiltValueEnumConst(wireName: r'lms.discussion.pin')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodPin =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodPin;
  @BuiltValueEnumConst(wireName: r'lms.discussion.lock')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodLock =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodLock;
  @BuiltValueEnumConst(wireName: r'lms.discussion.reopen')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodReopen =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodReopen;
  @BuiltValueEnumConst(wireName: r'lms.discussion.endorse')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodEndorse =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodEndorse;
  @BuiltValueEnumConst(wireName: r'lms.discussion.retention.execute')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodRetentionPeriodExecute =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodRetentionPeriodExecute;
  @BuiltValueEnumConst(wireName: r'lms.unlocking.graph.write')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodUnlockingPeriodGraphPeriodWrite =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodUnlockingPeriodGraphPeriodWrite;
  @BuiltValueEnumConst(wireName: r'lms.unlocking.state.read')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodUnlockingPeriodStatePeriodRead =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodUnlockingPeriodStatePeriodRead;
  @BuiltValueEnumConst(wireName: r'lms.unlocking.override')
  static const LmsDiscussionForumItemDtoViewerCapabilitiesEnum
  lmsPeriodUnlockingPeriodOverride =
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnum_lmsPeriodUnlockingPeriodOverride;

  static Serializer<LmsDiscussionForumItemDtoViewerCapabilitiesEnum>
  get serializer => _$lmsDiscussionForumItemDtoViewerCapabilitiesEnumSerializer;

  const LmsDiscussionForumItemDtoViewerCapabilitiesEnum._(String name)
    : super(name);

  static BuiltSet<LmsDiscussionForumItemDtoViewerCapabilitiesEnum> get values =>
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnumValues;
  static LmsDiscussionForumItemDtoViewerCapabilitiesEnum valueOf(String name) =>
      _$lmsDiscussionForumItemDtoViewerCapabilitiesEnumValueOf(name);
}
