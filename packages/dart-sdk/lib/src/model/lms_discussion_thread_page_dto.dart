//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_discussion_contribution_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_discussion_thread_state_dto.dart';
import 'package:brightpath_api/src/model/lms_discussion_keyset_cursor_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_thread_page_dto.g.dart';

/// LmsDiscussionThreadPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [viewerCapabilities] - Exact thread capabilities the caller holds here; [] by default.
/// * [thread]
@BuiltValue()
abstract class LmsDiscussionThreadPageDto
    implements
        Built<LmsDiscussionThreadPageDto, LmsDiscussionThreadPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<LmsDiscussionContributionViewDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  LmsDiscussionKeysetCursorDto? get nextCursor;

  /// Exact thread capabilities the caller holds here; [] by default.
  @BuiltValueField(wireName: r'viewer_capabilities')
  BuiltList<LmsDiscussionThreadPageDtoViewerCapabilitiesEnum>
  get viewerCapabilities;
  // enum viewerCapabilitiesEnum {  lms.discussion.topic.draft,  lms.discussion.topic.publish,  lms.discussion.reply,  lms.discussion.read,  lms.discussion.moderation.read,  lms.discussion.report,  lms.discussion.quarantine,  lms.discussion.block,  lms.discussion.escalate,  lms.discussion.safeguarding.read,  lms.discussion.correct,  lms.discussion.appeal,  lms.discussion.pin,  lms.discussion.lock,  lms.discussion.reopen,  lms.discussion.endorse,  lms.discussion.retention.execute,  lms.unlocking.graph.write,  lms.unlocking.state.read,  lms.unlocking.override,  };

  @BuiltValueField(wireName: r'thread')
  LmsDiscussionThreadStateDto get thread;

  LmsDiscussionThreadPageDto._();

  factory LmsDiscussionThreadPageDto([
    void updates(LmsDiscussionThreadPageDtoBuilder b),
  ]) = _$LmsDiscussionThreadPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionThreadPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionThreadPageDto> get serializer =>
      _$LmsDiscussionThreadPageDtoSerializer();
}

class _$LmsDiscussionThreadPageDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionThreadPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionThreadPageDto,
    _$LmsDiscussionThreadPageDto,
  ];

  @override
  final String wireName = r'LmsDiscussionThreadPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionThreadPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsDiscussionContributionViewDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(
              LmsDiscussionKeysetCursorDto,
            ),
          );
    yield r'viewer_capabilities';
    yield serializers.serialize(
      object.viewerCapabilities,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsDiscussionThreadPageDtoViewerCapabilitiesEnum),
      ]),
    );
    yield r'thread';
    yield serializers.serialize(
      object.thread,
      specifiedType: const FullType(LmsDiscussionThreadStateDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionThreadPageDto object, {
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
    required LmsDiscussionThreadPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsDiscussionContributionViewDto),
                    ]),
                  )
                  as BuiltList<LmsDiscussionContributionViewDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LmsDiscussionKeysetCursorDto,
                    ),
                  )
                  as LmsDiscussionKeysetCursorDto?;
          if (valueDes == null) continue;
          result.nextCursor.replace(valueDes);
          break;
        case r'viewer_capabilities':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        LmsDiscussionThreadPageDtoViewerCapabilitiesEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
                  >;
          result.viewerCapabilities.replace(valueDes);
          break;
        case r'thread':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LmsDiscussionThreadStateDto),
                  )
                  as LmsDiscussionThreadStateDto;
          result.thread.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionThreadPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionThreadPageDtoBuilder();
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

class LmsDiscussionThreadPageDtoViewerCapabilitiesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'lms.discussion.topic.draft')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodTopicPeriodDraft =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodTopicPeriodDraft;
  @BuiltValueEnumConst(wireName: r'lms.discussion.topic.publish')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodTopicPeriodPublish =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodTopicPeriodPublish;
  @BuiltValueEnumConst(wireName: r'lms.discussion.reply')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodReply =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodReply;
  @BuiltValueEnumConst(wireName: r'lms.discussion.read')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodRead =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodRead;
  @BuiltValueEnumConst(wireName: r'lms.discussion.moderation.read')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodModerationPeriodRead =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodModerationPeriodRead;
  @BuiltValueEnumConst(wireName: r'lms.discussion.report')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodReport =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodReport;
  @BuiltValueEnumConst(wireName: r'lms.discussion.quarantine')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodQuarantine =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodQuarantine;
  @BuiltValueEnumConst(wireName: r'lms.discussion.block')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodBlock =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodBlock;
  @BuiltValueEnumConst(wireName: r'lms.discussion.escalate')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodEscalate =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodEscalate;
  @BuiltValueEnumConst(wireName: r'lms.discussion.safeguarding.read')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodSafeguardingPeriodRead =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodSafeguardingPeriodRead;
  @BuiltValueEnumConst(wireName: r'lms.discussion.correct')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodCorrect =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodCorrect;
  @BuiltValueEnumConst(wireName: r'lms.discussion.appeal')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodAppeal =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodAppeal;
  @BuiltValueEnumConst(wireName: r'lms.discussion.pin')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodPin =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodPin;
  @BuiltValueEnumConst(wireName: r'lms.discussion.lock')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodLock =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodLock;
  @BuiltValueEnumConst(wireName: r'lms.discussion.reopen')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodReopen =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodReopen;
  @BuiltValueEnumConst(wireName: r'lms.discussion.endorse')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodEndorse =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodEndorse;
  @BuiltValueEnumConst(wireName: r'lms.discussion.retention.execute')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodDiscussionPeriodRetentionPeriodExecute =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodDiscussionPeriodRetentionPeriodExecute;
  @BuiltValueEnumConst(wireName: r'lms.unlocking.graph.write')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodUnlockingPeriodGraphPeriodWrite =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodUnlockingPeriodGraphPeriodWrite;
  @BuiltValueEnumConst(wireName: r'lms.unlocking.state.read')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodUnlockingPeriodStatePeriodRead =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodUnlockingPeriodStatePeriodRead;
  @BuiltValueEnumConst(wireName: r'lms.unlocking.override')
  static const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum
  lmsPeriodUnlockingPeriodOverride =
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnum_lmsPeriodUnlockingPeriodOverride;

  static Serializer<LmsDiscussionThreadPageDtoViewerCapabilitiesEnum>
  get serializer =>
      _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnumSerializer;

  const LmsDiscussionThreadPageDtoViewerCapabilitiesEnum._(String name)
    : super(name);

  static BuiltSet<LmsDiscussionThreadPageDtoViewerCapabilitiesEnum>
  get values => _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnumValues;
  static LmsDiscussionThreadPageDtoViewerCapabilitiesEnum valueOf(
    String name,
  ) => _$lmsDiscussionThreadPageDtoViewerCapabilitiesEnumValueOf(name);
}
