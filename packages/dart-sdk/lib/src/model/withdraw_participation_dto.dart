//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'withdraw_participation_dto.g.dart';

/// WithdrawParticipationDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class WithdrawParticipationDto
    implements
        Built<WithdrawParticipationDto, WithdrawParticipationDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  WithdrawParticipationDto._();

  factory WithdrawParticipationDto([
    void updates(WithdrawParticipationDtoBuilder b),
  ]) = _$WithdrawParticipationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WithdrawParticipationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WithdrawParticipationDto> get serializer =>
      _$WithdrawParticipationDtoSerializer();
}

class _$WithdrawParticipationDtoSerializer
    implements PrimitiveSerializer<WithdrawParticipationDto> {
  @override
  final Iterable<Type> types = const [
    WithdrawParticipationDto,
    _$WithdrawParticipationDto,
  ];

  @override
  final String wireName = r'WithdrawParticipationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WithdrawParticipationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WithdrawParticipationDto object, {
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
    required WithdrawParticipationDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WithdrawParticipationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WithdrawParticipationDtoBuilder();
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
