//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_moderation_summary_dto.g.dart';

/// LmsDiscussionModerationSummaryDto
///
/// Properties:
/// * [transitionId] - The decision an appeal names.
/// * [operation]
/// * [state]
/// * [appealable] - True only for the affected participant holding the appeal capability inside the school’s signed appeal window.
/// * [recordedAt]
@BuiltValue()
abstract class LmsDiscussionModerationSummaryDto
    implements
        Built<
          LmsDiscussionModerationSummaryDto,
          LmsDiscussionModerationSummaryDtoBuilder
        > {
  /// The decision an appeal names.
  @BuiltValueField(wireName: r'transition_id')
  String get transitionId;

  @BuiltValueField(wireName: r'operation')
  LmsDiscussionModerationSummaryDtoOperationEnum get operation;
  // enum operationEnum {  quarantine,  block,  };

  @BuiltValueField(wireName: r'state')
  LmsDiscussionModerationSummaryDtoStateEnum get state;
  // enum stateEnum {  in_effect,  appealed,  };

  /// True only for the affected participant holding the appeal capability inside the school’s signed appeal window.
  @BuiltValueField(wireName: r'appealable')
  bool get appealable;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  LmsDiscussionModerationSummaryDto._();

  factory LmsDiscussionModerationSummaryDto([
    void updates(LmsDiscussionModerationSummaryDtoBuilder b),
  ]) = _$LmsDiscussionModerationSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionModerationSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionModerationSummaryDto> get serializer =>
      _$LmsDiscussionModerationSummaryDtoSerializer();
}

class _$LmsDiscussionModerationSummaryDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionModerationSummaryDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionModerationSummaryDto,
    _$LmsDiscussionModerationSummaryDto,
  ];

  @override
  final String wireName = r'LmsDiscussionModerationSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionModerationSummaryDto object, {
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
        LmsDiscussionModerationSummaryDtoOperationEnum,
      ),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LmsDiscussionModerationSummaryDtoStateEnum),
    );
    yield r'appealable';
    yield serializers.serialize(
      object.appealable,
      specifiedType: const FullType(bool),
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
    LmsDiscussionModerationSummaryDto object, {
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
    required LmsDiscussionModerationSummaryDtoBuilder result,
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
                      LmsDiscussionModerationSummaryDtoOperationEnum,
                    ),
                  )
                  as LmsDiscussionModerationSummaryDtoOperationEnum;
          result.operation = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsDiscussionModerationSummaryDtoStateEnum,
                    ),
                  )
                  as LmsDiscussionModerationSummaryDtoStateEnum;
          result.state = valueDes;
          break;
        case r'appealable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.appealable = valueDes;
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
  LmsDiscussionModerationSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionModerationSummaryDtoBuilder();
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

class LmsDiscussionModerationSummaryDtoOperationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'quarantine')
  static const LmsDiscussionModerationSummaryDtoOperationEnum quarantine =
      _$lmsDiscussionModerationSummaryDtoOperationEnum_quarantine;
  @BuiltValueEnumConst(wireName: r'block')
  static const LmsDiscussionModerationSummaryDtoOperationEnum block =
      _$lmsDiscussionModerationSummaryDtoOperationEnum_block;

  static Serializer<LmsDiscussionModerationSummaryDtoOperationEnum>
  get serializer => _$lmsDiscussionModerationSummaryDtoOperationEnumSerializer;

  const LmsDiscussionModerationSummaryDtoOperationEnum._(String name)
    : super(name);

  static BuiltSet<LmsDiscussionModerationSummaryDtoOperationEnum> get values =>
      _$lmsDiscussionModerationSummaryDtoOperationEnumValues;
  static LmsDiscussionModerationSummaryDtoOperationEnum valueOf(String name) =>
      _$lmsDiscussionModerationSummaryDtoOperationEnumValueOf(name);
}

class LmsDiscussionModerationSummaryDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'in_effect')
  static const LmsDiscussionModerationSummaryDtoStateEnum inEffect =
      _$lmsDiscussionModerationSummaryDtoStateEnum_inEffect;
  @BuiltValueEnumConst(wireName: r'appealed')
  static const LmsDiscussionModerationSummaryDtoStateEnum appealed =
      _$lmsDiscussionModerationSummaryDtoStateEnum_appealed;

  static Serializer<LmsDiscussionModerationSummaryDtoStateEnum>
  get serializer => _$lmsDiscussionModerationSummaryDtoStateEnumSerializer;

  const LmsDiscussionModerationSummaryDtoStateEnum._(String name) : super(name);

  static BuiltSet<LmsDiscussionModerationSummaryDtoStateEnum> get values =>
      _$lmsDiscussionModerationSummaryDtoStateEnumValues;
  static LmsDiscussionModerationSummaryDtoStateEnum valueOf(String name) =>
      _$lmsDiscussionModerationSummaryDtoStateEnumValueOf(name);
}
