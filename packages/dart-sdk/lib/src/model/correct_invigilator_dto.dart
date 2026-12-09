//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'correct_invigilator_dto.g.dart';

/// CorrectInvigilatorDto
///
/// Properties:
/// * [expectedVersion] - Base lifecycle version read by the caller
/// * [correctsTransitionId] - The latest transition being corrected
/// * [reason] - Reason for the correction
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class CorrectInvigilatorDto
    implements Built<CorrectInvigilatorDto, CorrectInvigilatorDtoBuilder> {
  /// Base lifecycle version read by the caller
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// The latest transition being corrected
  @BuiltValueField(wireName: r'corrects_transition_id')
  String get correctsTransitionId;

  /// Reason for the correction
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CorrectInvigilatorDto._();

  factory CorrectInvigilatorDto([
    void updates(CorrectInvigilatorDtoBuilder b),
  ]) = _$CorrectInvigilatorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CorrectInvigilatorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CorrectInvigilatorDto> get serializer =>
      _$CorrectInvigilatorDtoSerializer();
}

class _$CorrectInvigilatorDtoSerializer
    implements PrimitiveSerializer<CorrectInvigilatorDto> {
  @override
  final Iterable<Type> types = const [
    CorrectInvigilatorDto,
    _$CorrectInvigilatorDto,
  ];

  @override
  final String wireName = r'CorrectInvigilatorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CorrectInvigilatorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'corrects_transition_id';
    yield serializers.serialize(
      object.correctsTransitionId,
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
    CorrectInvigilatorDto object, {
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
    required CorrectInvigilatorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'corrects_transition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctsTransitionId = valueDes;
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
  CorrectInvigilatorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CorrectInvigilatorDtoBuilder();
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
