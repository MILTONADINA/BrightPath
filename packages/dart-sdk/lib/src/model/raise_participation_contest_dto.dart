//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'raise_participation_contest_dto.g.dart';

/// RaiseParticipationContestDto
///
/// Properties:
/// * [valueId] - Indicator value being contested
/// * [reason]
/// * [intentId] - Idempotency key for this contest
@BuiltValue()
abstract class RaiseParticipationContestDto
    implements
        Built<
          RaiseParticipationContestDto,
          RaiseParticipationContestDtoBuilder
        > {
  /// Indicator value being contested
  @BuiltValueField(wireName: r'value_id')
  String get valueId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Idempotency key for this contest
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RaiseParticipationContestDto._();

  factory RaiseParticipationContestDto([
    void updates(RaiseParticipationContestDtoBuilder b),
  ]) = _$RaiseParticipationContestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RaiseParticipationContestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RaiseParticipationContestDto> get serializer =>
      _$RaiseParticipationContestDtoSerializer();
}

class _$RaiseParticipationContestDtoSerializer
    implements PrimitiveSerializer<RaiseParticipationContestDto> {
  @override
  final Iterable<Type> types = const [
    RaiseParticipationContestDto,
    _$RaiseParticipationContestDto,
  ];

  @override
  final String wireName = r'RaiseParticipationContestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RaiseParticipationContestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'value_id';
    yield serializers.serialize(
      object.valueId,
      specifiedType: const FullType(String),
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
    RaiseParticipationContestDto object, {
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
    required RaiseParticipationContestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'value_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.valueId = valueDes;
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
  RaiseParticipationContestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RaiseParticipationContestDtoBuilder();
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
