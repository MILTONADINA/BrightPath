//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrol_participation_dto.g.dart';

/// EnrolParticipationDto
///
/// Properties:
/// * [learnerId] - Learner in the caller school leaf
/// * [periodId]
/// * [intentId] - Replay key (FR-009)
@BuiltValue()
abstract class EnrolParticipationDto
    implements Built<EnrolParticipationDto, EnrolParticipationDtoBuilder> {
  /// Learner in the caller school leaf
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  /// Replay key (FR-009)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  EnrolParticipationDto._();

  factory EnrolParticipationDto([
    void updates(EnrolParticipationDtoBuilder b),
  ]) = _$EnrolParticipationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrolParticipationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolParticipationDto> get serializer =>
      _$EnrolParticipationDtoSerializer();
}

class _$EnrolParticipationDtoSerializer
    implements PrimitiveSerializer<EnrolParticipationDto> {
  @override
  final Iterable<Type> types = const [
    EnrolParticipationDto,
    _$EnrolParticipationDto,
  ];

  @override
  final String wireName = r'EnrolParticipationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolParticipationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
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
    EnrolParticipationDto object, {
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
    required EnrolParticipationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodId = valueDes;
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
  EnrolParticipationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolParticipationDtoBuilder();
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
