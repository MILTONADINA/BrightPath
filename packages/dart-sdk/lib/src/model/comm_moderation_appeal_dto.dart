//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_appeal_dto.g.dart';

/// CommModerationAppealDto
///
/// Properties:
/// * [intentId] - Idempotency key for this step
/// * [reasons] - Plain-language reasons recorded with the step
@BuiltValue()
abstract class CommModerationAppealDto
    implements Built<CommModerationAppealDto, CommModerationAppealDtoBuilder> {
  /// Idempotency key for this step
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Plain-language reasons recorded with the step
  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  CommModerationAppealDto._();

  factory CommModerationAppealDto([
    void updates(CommModerationAppealDtoBuilder b),
  ]) = _$CommModerationAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationAppealDto> get serializer =>
      _$CommModerationAppealDtoSerializer();
}

class _$CommModerationAppealDtoSerializer
    implements PrimitiveSerializer<CommModerationAppealDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationAppealDto,
    _$CommModerationAppealDto,
  ];

  @override
  final String wireName = r'CommModerationAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationAppealDto object, {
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
    required CommModerationAppealDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasons = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommModerationAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationAppealDtoBuilder();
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
