//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_expiry_policy_dto.g.dart';

/// RecordExpiryPolicyDto
///
/// Properties:
/// * [deadlinePolicyRef]
/// * [intentId]
@BuiltValue()
abstract class RecordExpiryPolicyDto
    implements Built<RecordExpiryPolicyDto, RecordExpiryPolicyDtoBuilder> {
  @BuiltValueField(wireName: r'deadline_policy_ref')
  String get deadlinePolicyRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordExpiryPolicyDto._();

  factory RecordExpiryPolicyDto(
      [void updates(RecordExpiryPolicyDtoBuilder b)]) = _$RecordExpiryPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordExpiryPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordExpiryPolicyDto> get serializer =>
      _$RecordExpiryPolicyDtoSerializer();
}

class _$RecordExpiryPolicyDtoSerializer
    implements PrimitiveSerializer<RecordExpiryPolicyDto> {
  @override
  final Iterable<Type> types = const [
    RecordExpiryPolicyDto,
    _$RecordExpiryPolicyDto
  ];

  @override
  final String wireName = r'RecordExpiryPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordExpiryPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'deadline_policy_ref';
    yield serializers.serialize(
      object.deadlinePolicyRef,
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
    RecordExpiryPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RecordExpiryPolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'deadline_policy_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.deadlinePolicyRef = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  RecordExpiryPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordExpiryPolicyDtoBuilder();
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
