//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'withdraw_recruitment_application_dto.g.dart';

/// WithdrawRecruitmentApplicationDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same withdrawal.
@BuiltValue()
abstract class WithdrawRecruitmentApplicationDto
    implements
        Built<
          WithdrawRecruitmentApplicationDto,
          WithdrawRecruitmentApplicationDtoBuilder
        > {
  /// Client intent id; a replay returns the same withdrawal.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  WithdrawRecruitmentApplicationDto._();

  factory WithdrawRecruitmentApplicationDto([
    void updates(WithdrawRecruitmentApplicationDtoBuilder b),
  ]) = _$WithdrawRecruitmentApplicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WithdrawRecruitmentApplicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WithdrawRecruitmentApplicationDto> get serializer =>
      _$WithdrawRecruitmentApplicationDtoSerializer();
}

class _$WithdrawRecruitmentApplicationDtoSerializer
    implements PrimitiveSerializer<WithdrawRecruitmentApplicationDto> {
  @override
  final Iterable<Type> types = const [
    WithdrawRecruitmentApplicationDto,
    _$WithdrawRecruitmentApplicationDto,
  ];

  @override
  final String wireName = r'WithdrawRecruitmentApplicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WithdrawRecruitmentApplicationDto object, {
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
    WithdrawRecruitmentApplicationDto object, {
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
    required WithdrawRecruitmentApplicationDtoBuilder result,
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
  WithdrawRecruitmentApplicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WithdrawRecruitmentApplicationDtoBuilder();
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
