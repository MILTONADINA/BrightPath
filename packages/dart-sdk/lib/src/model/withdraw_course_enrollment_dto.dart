//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'withdraw_course_enrollment_dto.g.dart';

/// WithdrawCourseEnrollmentDto
///
/// Properties:
/// * [reason]
@BuiltValue()
abstract class WithdrawCourseEnrollmentDto
    implements
        Built<WithdrawCourseEnrollmentDto, WithdrawCourseEnrollmentDtoBuilder> {
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  WithdrawCourseEnrollmentDto._();

  factory WithdrawCourseEnrollmentDto([
    void updates(WithdrawCourseEnrollmentDtoBuilder b),
  ]) = _$WithdrawCourseEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WithdrawCourseEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WithdrawCourseEnrollmentDto> get serializer =>
      _$WithdrawCourseEnrollmentDtoSerializer();
}

class _$WithdrawCourseEnrollmentDtoSerializer
    implements PrimitiveSerializer<WithdrawCourseEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    WithdrawCourseEnrollmentDto,
    _$WithdrawCourseEnrollmentDto,
  ];

  @override
  final String wireName = r'WithdrawCourseEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WithdrawCourseEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    WithdrawCourseEnrollmentDto object, {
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
    required WithdrawCourseEnrollmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  WithdrawCourseEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WithdrawCourseEnrollmentDtoBuilder();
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
