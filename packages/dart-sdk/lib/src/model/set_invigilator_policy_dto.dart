//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'set_invigilator_policy_dto.g.dart';

/// SetInvigilatorPolicyDto
///
/// Properties:
/// * [acknowledgmentRequired] - When true, a replacement is refused unless the replacement invigilator has a recorded acknowledgment for the slot
/// * [reason] - Reason for the policy version
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class SetInvigilatorPolicyDto
    implements Built<SetInvigilatorPolicyDto, SetInvigilatorPolicyDtoBuilder> {
  /// When true, a replacement is refused unless the replacement invigilator has a recorded acknowledgment for the slot
  @BuiltValueField(wireName: r'acknowledgment_required')
  bool get acknowledgmentRequired;

  /// Reason for the policy version
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  SetInvigilatorPolicyDto._();

  factory SetInvigilatorPolicyDto([
    void updates(SetInvigilatorPolicyDtoBuilder b),
  ]) = _$SetInvigilatorPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SetInvigilatorPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SetInvigilatorPolicyDto> get serializer =>
      _$SetInvigilatorPolicyDtoSerializer();
}

class _$SetInvigilatorPolicyDtoSerializer
    implements PrimitiveSerializer<SetInvigilatorPolicyDto> {
  @override
  final Iterable<Type> types = const [
    SetInvigilatorPolicyDto,
    _$SetInvigilatorPolicyDto,
  ];

  @override
  final String wireName = r'SetInvigilatorPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SetInvigilatorPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'acknowledgment_required';
    yield serializers.serialize(
      object.acknowledgmentRequired,
      specifiedType: const FullType(bool),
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
    SetInvigilatorPolicyDto object, {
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
    required SetInvigilatorPolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'acknowledgment_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.acknowledgmentRequired = valueDes;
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
  SetInvigilatorPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SetInvigilatorPolicyDtoBuilder();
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
