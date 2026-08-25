//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'withdraw_subject_combination_dto.g.dart';

/// WithdrawSubjectCombinationDto
///
/// Properties:
/// * [registrationId] - Registration identifier
/// * [reason] - Reason for withdrawal
@BuiltValue()
abstract class WithdrawSubjectCombinationDto
    implements
        Built<
          WithdrawSubjectCombinationDto,
          WithdrawSubjectCombinationDtoBuilder
        > {
  /// Registration identifier
  @BuiltValueField(wireName: r'registration_id')
  String get registrationId;

  /// Reason for withdrawal
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  WithdrawSubjectCombinationDto._();

  factory WithdrawSubjectCombinationDto([
    void updates(WithdrawSubjectCombinationDtoBuilder b),
  ]) = _$WithdrawSubjectCombinationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WithdrawSubjectCombinationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WithdrawSubjectCombinationDto> get serializer =>
      _$WithdrawSubjectCombinationDtoSerializer();
}

class _$WithdrawSubjectCombinationDtoSerializer
    implements PrimitiveSerializer<WithdrawSubjectCombinationDto> {
  @override
  final Iterable<Type> types = const [
    WithdrawSubjectCombinationDto,
    _$WithdrawSubjectCombinationDto,
  ];

  @override
  final String wireName = r'WithdrawSubjectCombinationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WithdrawSubjectCombinationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'registration_id';
    yield serializers.serialize(
      object.registrationId,
      specifiedType: const FullType(String),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WithdrawSubjectCombinationDto object, {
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
    required WithdrawSubjectCombinationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'registration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registrationId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WithdrawSubjectCombinationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WithdrawSubjectCombinationDtoBuilder();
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
