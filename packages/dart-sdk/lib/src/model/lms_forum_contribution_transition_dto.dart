//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forum_contribution_transition_dto.g.dart';

/// LmsForumContributionTransitionDto
///
/// Properties:
/// * [baseVersion] - state_version the caller last read
/// * [reason]
/// * [intentId]
@BuiltValue()
abstract class LmsForumContributionTransitionDto
    implements
        Built<
          LmsForumContributionTransitionDto,
          LmsForumContributionTransitionDtoBuilder
        > {
  /// state_version the caller last read
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LmsForumContributionTransitionDto._();

  factory LmsForumContributionTransitionDto([
    void updates(LmsForumContributionTransitionDtoBuilder b),
  ]) = _$LmsForumContributionTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumContributionTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumContributionTransitionDto> get serializer =>
      _$LmsForumContributionTransitionDtoSerializer();
}

class _$LmsForumContributionTransitionDtoSerializer
    implements PrimitiveSerializer<LmsForumContributionTransitionDto> {
  @override
  final Iterable<Type> types = const [
    LmsForumContributionTransitionDto,
    _$LmsForumContributionTransitionDto,
  ];

  @override
  final String wireName = r'LmsForumContributionTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumContributionTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsForumContributionTransitionDto object, {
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
    required LmsForumContributionTransitionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsForumContributionTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumContributionTransitionDtoBuilder();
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
