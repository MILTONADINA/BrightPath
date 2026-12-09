//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_forum_reply_read_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_forum_counters_dto.dart';
import 'package:brightpath_api/src/model/lms_forum_topic_capabilities_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forum_topic_read_dto.g.dart';

/// LmsForumTopicReadDto
///
/// Properties:
/// * [id]
/// * [forumId]
/// * [currentVersion]
/// * [pinState]
/// * [lockState]
/// * [stateVersion]
/// * [title]
/// * [body] - Validated allowlist document
/// * [bodyHtml] - Inert HTML from the safe renderer
/// * [authorId]
/// * [createdAt]
/// * [counters]
/// * [capabilities]
/// * [replies]
/// * [nextReplyCursor]
@BuiltValue()
abstract class LmsForumTopicReadDto
    implements Built<LmsForumTopicReadDto, LmsForumTopicReadDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'forum_id')
  String get forumId;

  @BuiltValueField(wireName: r'current_version')
  num get currentVersion;

  @BuiltValueField(wireName: r'pin_state')
  LmsForumTopicReadDtoPinStateEnum get pinState;
  // enum pinStateEnum {  unpinned,  pinned,  };

  @BuiltValueField(wireName: r'lock_state')
  LmsForumTopicReadDtoLockStateEnum get lockState;
  // enum lockStateEnum {  open,  locked,  };

  @BuiltValueField(wireName: r'state_version')
  num get stateVersion;

  @BuiltValueField(wireName: r'title')
  String get title;

  /// Validated allowlist document
  @BuiltValueField(wireName: r'body')
  BuiltMap<String, JsonObject?> get body;

  /// Inert HTML from the safe renderer
  @BuiltValueField(wireName: r'body_html')
  String get bodyHtml;

  @BuiltValueField(wireName: r'author_id')
  String get authorId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'counters')
  LmsForumCountersDto get counters;

  @BuiltValueField(wireName: r'capabilities')
  LmsForumTopicCapabilitiesDto get capabilities;

  @BuiltValueField(wireName: r'replies')
  BuiltList<LmsForumReplyReadDto> get replies;

  @BuiltValueField(wireName: r'next_reply_cursor')
  String? get nextReplyCursor;

  LmsForumTopicReadDto._();

  factory LmsForumTopicReadDto([void updates(LmsForumTopicReadDtoBuilder b)]) =
      _$LmsForumTopicReadDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumTopicReadDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumTopicReadDto> get serializer =>
      _$LmsForumTopicReadDtoSerializer();
}

class _$LmsForumTopicReadDtoSerializer
    implements PrimitiveSerializer<LmsForumTopicReadDto> {
  @override
  final Iterable<Type> types = const [
    LmsForumTopicReadDto,
    _$LmsForumTopicReadDto,
  ];

  @override
  final String wireName = r'LmsForumTopicReadDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumTopicReadDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'forum_id';
    yield serializers.serialize(
      object.forumId,
      specifiedType: const FullType(String),
    );
    yield r'current_version';
    yield serializers.serialize(
      object.currentVersion,
      specifiedType: const FullType(num),
    );
    yield r'pin_state';
    yield serializers.serialize(
      object.pinState,
      specifiedType: const FullType(LmsForumTopicReadDtoPinStateEnum),
    );
    yield r'lock_state';
    yield serializers.serialize(
      object.lockState,
      specifiedType: const FullType(LmsForumTopicReadDtoLockStateEnum),
    );
    yield r'state_version';
    yield serializers.serialize(
      object.stateVersion,
      specifiedType: const FullType(num),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'body_html';
    yield serializers.serialize(
      object.bodyHtml,
      specifiedType: const FullType(String),
    );
    yield r'author_id';
    yield serializers.serialize(
      object.authorId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'counters';
    yield serializers.serialize(
      object.counters,
      specifiedType: const FullType(LmsForumCountersDto),
    );
    yield r'capabilities';
    yield serializers.serialize(
      object.capabilities,
      specifiedType: const FullType(LmsForumTopicCapabilitiesDto),
    );
    yield r'replies';
    yield serializers.serialize(
      object.replies,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsForumReplyReadDto),
      ]),
    );
    yield r'next_reply_cursor';
    yield object.nextReplyCursor == null
        ? null
        : serializers.serialize(
            object.nextReplyCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsForumTopicReadDto object, {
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
    required LmsForumTopicReadDtoBuilder result,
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
        case r'forum_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.forumId = valueDes;
          break;
        case r'current_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentVersion = valueDes;
          break;
        case r'pin_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsForumTopicReadDtoPinStateEnum,
                    ),
                  )
                  as LmsForumTopicReadDtoPinStateEnum;
          result.pinState = valueDes;
          break;
        case r'lock_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsForumTopicReadDtoLockStateEnum,
                    ),
                  )
                  as LmsForumTopicReadDtoLockStateEnum;
          result.lockState = valueDes;
          break;
        case r'state_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.stateVersion = valueDes;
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
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.body.replace(valueDes);
          break;
        case r'body_html':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bodyHtml = valueDes;
          break;
        case r'author_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorId = valueDes;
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
        case r'counters':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LmsForumCountersDto),
                  )
                  as LmsForumCountersDto;
          result.counters.replace(valueDes);
          break;
        case r'capabilities':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LmsForumTopicCapabilitiesDto),
                  )
                  as LmsForumTopicCapabilitiesDto;
          result.capabilities.replace(valueDes);
          break;
        case r'replies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsForumReplyReadDto),
                    ]),
                  )
                  as BuiltList<LmsForumReplyReadDto>;
          result.replies.replace(valueDes);
          break;
        case r'next_reply_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextReplyCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsForumTopicReadDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumTopicReadDtoBuilder();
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

class LmsForumTopicReadDtoPinStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'unpinned')
  static const LmsForumTopicReadDtoPinStateEnum unpinned =
      _$lmsForumTopicReadDtoPinStateEnum_unpinned;
  @BuiltValueEnumConst(wireName: r'pinned')
  static const LmsForumTopicReadDtoPinStateEnum pinned =
      _$lmsForumTopicReadDtoPinStateEnum_pinned;

  static Serializer<LmsForumTopicReadDtoPinStateEnum> get serializer =>
      _$lmsForumTopicReadDtoPinStateEnumSerializer;

  const LmsForumTopicReadDtoPinStateEnum._(String name) : super(name);

  static BuiltSet<LmsForumTopicReadDtoPinStateEnum> get values =>
      _$lmsForumTopicReadDtoPinStateEnumValues;
  static LmsForumTopicReadDtoPinStateEnum valueOf(String name) =>
      _$lmsForumTopicReadDtoPinStateEnumValueOf(name);
}

class LmsForumTopicReadDtoLockStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'open')
  static const LmsForumTopicReadDtoLockStateEnum open =
      _$lmsForumTopicReadDtoLockStateEnum_open;
  @BuiltValueEnumConst(wireName: r'locked')
  static const LmsForumTopicReadDtoLockStateEnum locked =
      _$lmsForumTopicReadDtoLockStateEnum_locked;

  static Serializer<LmsForumTopicReadDtoLockStateEnum> get serializer =>
      _$lmsForumTopicReadDtoLockStateEnumSerializer;

  const LmsForumTopicReadDtoLockStateEnum._(String name) : super(name);

  static BuiltSet<LmsForumTopicReadDtoLockStateEnum> get values =>
      _$lmsForumTopicReadDtoLockStateEnumValues;
  static LmsForumTopicReadDtoLockStateEnum valueOf(String name) =>
      _$lmsForumTopicReadDtoLockStateEnumValueOf(name);
}
