//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_transition_view_dto.g.dart';

/// LmsDiscussionTransitionViewDto
///
/// Properties:
/// * [transitionId]
/// * [operation]
/// * [objectKind]
/// * [objectId]
/// * [baseVersion]
/// * [resultVersion]
/// * [recordedAt]
@BuiltValue()
abstract class LmsDiscussionTransitionViewDto
    implements
        Built<
          LmsDiscussionTransitionViewDto,
          LmsDiscussionTransitionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'transition_id')
  String get transitionId;

  @BuiltValueField(wireName: r'operation')
  LmsDiscussionTransitionViewDtoOperationEnum get operation;
  // enum operationEnum {  draft,  publish,  reply,  report,  quarantine,  block,  escalate,  correct,  appeal,  pin,  lock,  unlock,  endorse,  };

  @BuiltValueField(wireName: r'object_kind')
  LmsDiscussionTransitionViewDtoObjectKindEnum get objectKind;
  // enum objectKindEnum {  topic,  contribution,  participant,  };

  @BuiltValueField(wireName: r'object_id')
  String get objectId;

  @BuiltValueField(wireName: r'base_version')
  int get baseVersion;

  @BuiltValueField(wireName: r'result_version')
  int get resultVersion;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  LmsDiscussionTransitionViewDto._();

  factory LmsDiscussionTransitionViewDto([
    void updates(LmsDiscussionTransitionViewDtoBuilder b),
  ]) = _$LmsDiscussionTransitionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionTransitionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionTransitionViewDto> get serializer =>
      _$LmsDiscussionTransitionViewDtoSerializer();
}

class _$LmsDiscussionTransitionViewDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionTransitionViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionTransitionViewDto,
    _$LmsDiscussionTransitionViewDto,
  ];

  @override
  final String wireName = r'LmsDiscussionTransitionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionTransitionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'transition_id';
    yield serializers.serialize(
      object.transitionId,
      specifiedType: const FullType(String),
    );
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(
        LmsDiscussionTransitionViewDtoOperationEnum,
      ),
    );
    yield r'object_kind';
    yield serializers.serialize(
      object.objectKind,
      specifiedType: const FullType(
        LmsDiscussionTransitionViewDtoObjectKindEnum,
      ),
    );
    yield r'object_id';
    yield serializers.serialize(
      object.objectId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(int),
    );
    yield r'result_version';
    yield serializers.serialize(
      object.resultVersion,
      specifiedType: const FullType(int),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionTransitionViewDto object, {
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
    required LmsDiscussionTransitionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'transition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.transitionId = valueDes;
          break;
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsDiscussionTransitionViewDtoOperationEnum,
                    ),
                  )
                  as LmsDiscussionTransitionViewDtoOperationEnum;
          result.operation = valueDes;
          break;
        case r'object_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsDiscussionTransitionViewDtoObjectKindEnum,
                    ),
                  )
                  as LmsDiscussionTransitionViewDtoObjectKindEnum;
          result.objectKind = valueDes;
          break;
        case r'object_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.objectId = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.baseVersion = valueDes;
          break;
        case r'result_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.resultVersion = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionTransitionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionTransitionViewDtoBuilder();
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

class LmsDiscussionTransitionViewDtoOperationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const LmsDiscussionTransitionViewDtoOperationEnum draft =
      _$lmsDiscussionTransitionViewDtoOperationEnum_draft;
  @BuiltValueEnumConst(wireName: r'publish')
  static const LmsDiscussionTransitionViewDtoOperationEnum publish =
      _$lmsDiscussionTransitionViewDtoOperationEnum_publish;
  @BuiltValueEnumConst(wireName: r'reply')
  static const LmsDiscussionTransitionViewDtoOperationEnum reply =
      _$lmsDiscussionTransitionViewDtoOperationEnum_reply;
  @BuiltValueEnumConst(wireName: r'report')
  static const LmsDiscussionTransitionViewDtoOperationEnum report =
      _$lmsDiscussionTransitionViewDtoOperationEnum_report;
  @BuiltValueEnumConst(wireName: r'quarantine')
  static const LmsDiscussionTransitionViewDtoOperationEnum quarantine =
      _$lmsDiscussionTransitionViewDtoOperationEnum_quarantine;
  @BuiltValueEnumConst(wireName: r'block')
  static const LmsDiscussionTransitionViewDtoOperationEnum block =
      _$lmsDiscussionTransitionViewDtoOperationEnum_block;
  @BuiltValueEnumConst(wireName: r'escalate')
  static const LmsDiscussionTransitionViewDtoOperationEnum escalate =
      _$lmsDiscussionTransitionViewDtoOperationEnum_escalate;
  @BuiltValueEnumConst(wireName: r'correct')
  static const LmsDiscussionTransitionViewDtoOperationEnum correct =
      _$lmsDiscussionTransitionViewDtoOperationEnum_correct;
  @BuiltValueEnumConst(wireName: r'appeal')
  static const LmsDiscussionTransitionViewDtoOperationEnum appeal =
      _$lmsDiscussionTransitionViewDtoOperationEnum_appeal;
  @BuiltValueEnumConst(wireName: r'pin')
  static const LmsDiscussionTransitionViewDtoOperationEnum pin =
      _$lmsDiscussionTransitionViewDtoOperationEnum_pin;
  @BuiltValueEnumConst(wireName: r'lock')
  static const LmsDiscussionTransitionViewDtoOperationEnum lock =
      _$lmsDiscussionTransitionViewDtoOperationEnum_lock;
  @BuiltValueEnumConst(wireName: r'unlock')
  static const LmsDiscussionTransitionViewDtoOperationEnum unlock =
      _$lmsDiscussionTransitionViewDtoOperationEnum_unlock;
  @BuiltValueEnumConst(wireName: r'endorse')
  static const LmsDiscussionTransitionViewDtoOperationEnum endorse =
      _$lmsDiscussionTransitionViewDtoOperationEnum_endorse;

  static Serializer<LmsDiscussionTransitionViewDtoOperationEnum>
  get serializer => _$lmsDiscussionTransitionViewDtoOperationEnumSerializer;

  const LmsDiscussionTransitionViewDtoOperationEnum._(String name)
    : super(name);

  static BuiltSet<LmsDiscussionTransitionViewDtoOperationEnum> get values =>
      _$lmsDiscussionTransitionViewDtoOperationEnumValues;
  static LmsDiscussionTransitionViewDtoOperationEnum valueOf(String name) =>
      _$lmsDiscussionTransitionViewDtoOperationEnumValueOf(name);
}

class LmsDiscussionTransitionViewDtoObjectKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'topic')
  static const LmsDiscussionTransitionViewDtoObjectKindEnum topic =
      _$lmsDiscussionTransitionViewDtoObjectKindEnum_topic;
  @BuiltValueEnumConst(wireName: r'contribution')
  static const LmsDiscussionTransitionViewDtoObjectKindEnum contribution =
      _$lmsDiscussionTransitionViewDtoObjectKindEnum_contribution;
  @BuiltValueEnumConst(wireName: r'participant')
  static const LmsDiscussionTransitionViewDtoObjectKindEnum participant =
      _$lmsDiscussionTransitionViewDtoObjectKindEnum_participant;

  static Serializer<LmsDiscussionTransitionViewDtoObjectKindEnum>
  get serializer => _$lmsDiscussionTransitionViewDtoObjectKindEnumSerializer;

  const LmsDiscussionTransitionViewDtoObjectKindEnum._(String name)
    : super(name);

  static BuiltSet<LmsDiscussionTransitionViewDtoObjectKindEnum> get values =>
      _$lmsDiscussionTransitionViewDtoObjectKindEnumValues;
  static LmsDiscussionTransitionViewDtoObjectKindEnum valueOf(String name) =>
      _$lmsDiscussionTransitionViewDtoObjectKindEnumValueOf(name);
}
