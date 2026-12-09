//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_biometric_enrolment_view_dto.g.dart';

/// TertiaryAttendanceBiometricEnrolmentViewDto
///
/// Properties:
/// * [enrolmentId]
@BuiltValue()
abstract class TertiaryAttendanceBiometricEnrolmentViewDto
    implements
        Built<
          TertiaryAttendanceBiometricEnrolmentViewDto,
          TertiaryAttendanceBiometricEnrolmentViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'enrolment_id')
  String get enrolmentId;

  TertiaryAttendanceBiometricEnrolmentViewDto._();

  factory TertiaryAttendanceBiometricEnrolmentViewDto([
    void updates(TertiaryAttendanceBiometricEnrolmentViewDtoBuilder b),
  ]) = _$TertiaryAttendanceBiometricEnrolmentViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceBiometricEnrolmentViewDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceBiometricEnrolmentViewDto>
  get serializer => _$TertiaryAttendanceBiometricEnrolmentViewDtoSerializer();
}

class _$TertiaryAttendanceBiometricEnrolmentViewDtoSerializer
    implements
        PrimitiveSerializer<TertiaryAttendanceBiometricEnrolmentViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceBiometricEnrolmentViewDto,
    _$TertiaryAttendanceBiometricEnrolmentViewDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceBiometricEnrolmentViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceBiometricEnrolmentViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'enrolment_id';
    yield serializers.serialize(
      object.enrolmentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceBiometricEnrolmentViewDto object, {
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
    required TertiaryAttendanceBiometricEnrolmentViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'enrolment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.enrolmentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceBiometricEnrolmentViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceBiometricEnrolmentViewDtoBuilder();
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
