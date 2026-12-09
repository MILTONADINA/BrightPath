//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forum_topic_state_dto.g.dart';

/// LmsForumTopicStateDto
///
/// Properties:
/// * [id]
/// * [forumId]
/// * [currentVersion]
/// * [pinState]
/// * [lockState]
/// * [stateVersion]
@BuiltValue()
abstract class LmsForumTopicStateDto
    implements Built<LmsForumTopicStateDto, LmsForumTopicStateDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'forum_id')
  String get forumId;

  @BuiltValueField(wireName: r'current_version')
  num get currentVersion;

  @BuiltValueField(wireName: r'pin_state')
  LmsForumTopicStateDtoPinStateEnum get pinState;
  // enum pinStateEnum {  unpinned,  pinned,  };

  @BuiltValueField(wireName: r'lock_state')
  LmsForumTopicStateDtoLockStateEnum get lockState;
  // enum lockStateEnum {  open,  locked,  };

  @BuiltValueField(wireName: r'state_version')
  num get stateVersion;

  LmsForumTopicStateDto._();

  factory LmsForumTopicStateDto([
    void updates(LmsForumTopicStateDtoBuilder b),
  ]) = _$LmsForumTopicStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumTopicStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumTopicStateDto> get serializer =>
      _$LmsForumTopicStateDtoSerializer();
}

class _$LmsForumTopicStateDtoSerializer
    implements PrimitiveSerializer<LmsForumTopicStateDto> {
  @override
  final Iterable<Type> types = const [
    LmsForumTopicStateDto,
    _$LmsForumTopicStateDto,
  ];

  @override
  final String wireName = r'LmsForumTopicStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumTopicStateDto object, {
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
      specifiedType: const FullType(LmsForumTopicStateDtoPinStateEnum),
    );
    yield r'lock_state';
    yield serializers.serialize(
      object.lockState,
      specifiedType: const FullType(LmsForumTopicStateDtoLockStateEnum),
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
    LmsForumTopicStateDto object, {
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
    required LmsForumTopicStateDtoBuilder result,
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
                      LmsForumTopicStateDtoPinStateEnum,
                    ),
                  )
                  as LmsForumTopicStateDtoPinStateEnum;
          result.pinState = valueDes;
          break;
        case r'lock_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsForumTopicStateDtoLockStateEnum,
                    ),
                  )
                  as LmsForumTopicStateDtoLockStateEnum;
          result.lockState = valueDes;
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
  LmsForumTopicStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumTopicStateDtoBuilder();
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

class LmsForumTopicStateDtoPinStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'unpinned')
  static const LmsForumTopicStateDtoPinStateEnum unpinned =
      _$lmsForumTopicStateDtoPinStateEnum_unpinned;
  @BuiltValueEnumConst(wireName: r'pinned')
  static const LmsForumTopicStateDtoPinStateEnum pinned =
      _$lmsForumTopicStateDtoPinStateEnum_pinned;

  static Serializer<LmsForumTopicStateDtoPinStateEnum> get serializer =>
      _$lmsForumTopicStateDtoPinStateEnumSerializer;

  const LmsForumTopicStateDtoPinStateEnum._(String name) : super(name);

  static BuiltSet<LmsForumTopicStateDtoPinStateEnum> get values =>
      _$lmsForumTopicStateDtoPinStateEnumValues;
  static LmsForumTopicStateDtoPinStateEnum valueOf(String name) =>
      _$lmsForumTopicStateDtoPinStateEnumValueOf(name);
}

class LmsForumTopicStateDtoLockStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'open')
  static const LmsForumTopicStateDtoLockStateEnum open =
      _$lmsForumTopicStateDtoLockStateEnum_open;
  @BuiltValueEnumConst(wireName: r'locked')
  static const LmsForumTopicStateDtoLockStateEnum locked =
      _$lmsForumTopicStateDtoLockStateEnum_locked;

  static Serializer<LmsForumTopicStateDtoLockStateEnum> get serializer =>
      _$lmsForumTopicStateDtoLockStateEnumSerializer;

  const LmsForumTopicStateDtoLockStateEnum._(String name) : super(name);

  static BuiltSet<LmsForumTopicStateDtoLockStateEnum> get values =>
      _$lmsForumTopicStateDtoLockStateEnumValues;
  static LmsForumTopicStateDtoLockStateEnum valueOf(String name) =>
      _$lmsForumTopicStateDtoLockStateEnumValueOf(name);
}
