//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forum_reply_read_dto.g.dart';

/// LmsForumReplyReadDto
///
/// Properties:
/// * [id]
/// * [topicId]
/// * [topicVersion]
/// * [parentReplyId]
/// * [currentVersion]
/// * [endorsementState]
/// * [endorsedVersion]
/// * [stateVersion]
/// * [authorId]
/// * [body] - Validated allowlist document
/// * [bodyHtml] - Inert HTML from the safe renderer
/// * [createdAt]
@BuiltValue()
abstract class LmsForumReplyReadDto
    implements Built<LmsForumReplyReadDto, LmsForumReplyReadDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'topic_id')
  String get topicId;

  @BuiltValueField(wireName: r'topic_version')
  num get topicVersion;

  @BuiltValueField(wireName: r'parent_reply_id')
  String? get parentReplyId;

  @BuiltValueField(wireName: r'current_version')
  num get currentVersion;

  @BuiltValueField(wireName: r'endorsement_state')
  LmsForumReplyReadDtoEndorsementStateEnum get endorsementState;
  // enum endorsementStateEnum {  none,  endorsed,  };

  @BuiltValueField(wireName: r'endorsed_version')
  JsonObject? get endorsedVersion;

  @BuiltValueField(wireName: r'state_version')
  num get stateVersion;

  @BuiltValueField(wireName: r'author_id')
  String get authorId;

  /// Validated allowlist document
  @BuiltValueField(wireName: r'body')
  BuiltMap<String, JsonObject?> get body;

  /// Inert HTML from the safe renderer
  @BuiltValueField(wireName: r'body_html')
  String get bodyHtml;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LmsForumReplyReadDto._();

  factory LmsForumReplyReadDto([void updates(LmsForumReplyReadDtoBuilder b)]) =
      _$LmsForumReplyReadDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumReplyReadDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumReplyReadDto> get serializer =>
      _$LmsForumReplyReadDtoSerializer();
}

class _$LmsForumReplyReadDtoSerializer
    implements PrimitiveSerializer<LmsForumReplyReadDto> {
  @override
  final Iterable<Type> types = const [
    LmsForumReplyReadDto,
    _$LmsForumReplyReadDto,
  ];

  @override
  final String wireName = r'LmsForumReplyReadDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumReplyReadDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'topic_id';
    yield serializers.serialize(
      object.topicId,
      specifiedType: const FullType(String),
    );
    yield r'topic_version';
    yield serializers.serialize(
      object.topicVersion,
      specifiedType: const FullType(num),
    );
    yield r'parent_reply_id';
    yield object.parentReplyId == null
        ? null
        : serializers.serialize(
            object.parentReplyId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'current_version';
    yield serializers.serialize(
      object.currentVersion,
      specifiedType: const FullType(num),
    );
    yield r'endorsement_state';
    yield serializers.serialize(
      object.endorsementState,
      specifiedType: const FullType(LmsForumReplyReadDtoEndorsementStateEnum),
    );
    yield r'endorsed_version';
    yield object.endorsedVersion == null
        ? null
        : serializers.serialize(
            object.endorsedVersion,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'state_version';
    yield serializers.serialize(
      object.stateVersion,
      specifiedType: const FullType(num),
    );
    yield r'author_id';
    yield serializers.serialize(
      object.authorId,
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
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsForumReplyReadDto object, {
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
    required LmsForumReplyReadDtoBuilder result,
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
        case r'topic_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.topicId = valueDes;
          break;
        case r'topic_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.topicVersion = valueDes;
          break;
        case r'parent_reply_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.parentReplyId = valueDes;
          break;
        case r'current_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentVersion = valueDes;
          break;
        case r'endorsement_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsForumReplyReadDtoEndorsementStateEnum,
                    ),
                  )
                  as LmsForumReplyReadDtoEndorsementStateEnum;
          result.endorsementState = valueDes;
          break;
        case r'endorsed_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.endorsedVersion = valueDes;
          break;
        case r'state_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.stateVersion = valueDes;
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
  LmsForumReplyReadDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumReplyReadDtoBuilder();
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

class LmsForumReplyReadDtoEndorsementStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const LmsForumReplyReadDtoEndorsementStateEnum none =
      _$lmsForumReplyReadDtoEndorsementStateEnum_none;
  @BuiltValueEnumConst(wireName: r'endorsed')
  static const LmsForumReplyReadDtoEndorsementStateEnum endorsed =
      _$lmsForumReplyReadDtoEndorsementStateEnum_endorsed;

  static Serializer<LmsForumReplyReadDtoEndorsementStateEnum> get serializer =>
      _$lmsForumReplyReadDtoEndorsementStateEnumSerializer;

  const LmsForumReplyReadDtoEndorsementStateEnum._(String name) : super(name);

  static BuiltSet<LmsForumReplyReadDtoEndorsementStateEnum> get values =>
      _$lmsForumReplyReadDtoEndorsementStateEnumValues;
  static LmsForumReplyReadDtoEndorsementStateEnum valueOf(String name) =>
      _$lmsForumReplyReadDtoEndorsementStateEnumValueOf(name);
}
