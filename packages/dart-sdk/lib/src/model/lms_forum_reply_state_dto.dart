//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forum_reply_state_dto.g.dart';

/// LmsForumReplyStateDto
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
@BuiltValue()
abstract class LmsForumReplyStateDto
    implements Built<LmsForumReplyStateDto, LmsForumReplyStateDtoBuilder> {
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
  LmsForumReplyStateDtoEndorsementStateEnum get endorsementState;
  // enum endorsementStateEnum {  none,  endorsed,  };

  @BuiltValueField(wireName: r'endorsed_version')
  JsonObject? get endorsedVersion;

  @BuiltValueField(wireName: r'state_version')
  num get stateVersion;

  LmsForumReplyStateDto._();

  factory LmsForumReplyStateDto([
    void updates(LmsForumReplyStateDtoBuilder b),
  ]) = _$LmsForumReplyStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumReplyStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumReplyStateDto> get serializer =>
      _$LmsForumReplyStateDtoSerializer();
}

class _$LmsForumReplyStateDtoSerializer
    implements PrimitiveSerializer<LmsForumReplyStateDto> {
  @override
  final Iterable<Type> types = const [
    LmsForumReplyStateDto,
    _$LmsForumReplyStateDto,
  ];

  @override
  final String wireName = r'LmsForumReplyStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumReplyStateDto object, {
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
      specifiedType: const FullType(LmsForumReplyStateDtoEndorsementStateEnum),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsForumReplyStateDto object, {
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
    required LmsForumReplyStateDtoBuilder result,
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
                      LmsForumReplyStateDtoEndorsementStateEnum,
                    ),
                  )
                  as LmsForumReplyStateDtoEndorsementStateEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsForumReplyStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumReplyStateDtoBuilder();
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

class LmsForumReplyStateDtoEndorsementStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const LmsForumReplyStateDtoEndorsementStateEnum none =
      _$lmsForumReplyStateDtoEndorsementStateEnum_none;
  @BuiltValueEnumConst(wireName: r'endorsed')
  static const LmsForumReplyStateDtoEndorsementStateEnum endorsed =
      _$lmsForumReplyStateDtoEndorsementStateEnum_endorsed;

  static Serializer<LmsForumReplyStateDtoEndorsementStateEnum> get serializer =>
      _$lmsForumReplyStateDtoEndorsementStateEnumSerializer;

  const LmsForumReplyStateDtoEndorsementStateEnum._(String name) : super(name);

  static BuiltSet<LmsForumReplyStateDtoEndorsementStateEnum> get values =>
      _$lmsForumReplyStateDtoEndorsementStateEnumValues;
  static LmsForumReplyStateDtoEndorsementStateEnum valueOf(String name) =>
      _$lmsForumReplyStateDtoEndorsementStateEnumValueOf(name);
}
