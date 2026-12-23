//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'withdraw_school_capability_dto.g.dart';

/// WithdrawSchoolCapabilityDto
///
/// Properties:
/// * [intentId]
/// * [reason]
@BuiltValue()
abstract class WithdrawSchoolCapabilityDto
    implements
        Built<WithdrawSchoolCapabilityDto, WithdrawSchoolCapabilityDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  WithdrawSchoolCapabilityDto._();

  factory WithdrawSchoolCapabilityDto(
          [void updates(WithdrawSchoolCapabilityDtoBuilder b)]) =
      _$WithdrawSchoolCapabilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WithdrawSchoolCapabilityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WithdrawSchoolCapabilityDto> get serializer =>
      _$WithdrawSchoolCapabilityDtoSerializer();
}

class _$WithdrawSchoolCapabilityDtoSerializer
    implements PrimitiveSerializer<WithdrawSchoolCapabilityDto> {
  @override
  final Iterable<Type> types = const [
    WithdrawSchoolCapabilityDto,
    _$WithdrawSchoolCapabilityDto
  ];

  @override
  final String wireName = r'WithdrawSchoolCapabilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WithdrawSchoolCapabilityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WithdrawSchoolCapabilityDto object, {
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
    required WithdrawSchoolCapabilityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WithdrawSchoolCapabilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WithdrawSchoolCapabilityDtoBuilder();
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
