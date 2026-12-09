//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_biometric_enrolment_dto.g.dart';

/// TertiaryAttendanceBiometricEnrolmentDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
/// * [learnerId]
@BuiltValue()
abstract class TertiaryAttendanceBiometricEnrolmentDto
    implements
        Built<
          TertiaryAttendanceBiometricEnrolmentDto,
          TertiaryAttendanceBiometricEnrolmentDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  TertiaryAttendanceBiometricEnrolmentDto._();

  factory TertiaryAttendanceBiometricEnrolmentDto([
    void updates(TertiaryAttendanceBiometricEnrolmentDtoBuilder b),
  ]) = _$TertiaryAttendanceBiometricEnrolmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceBiometricEnrolmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceBiometricEnrolmentDto> get serializer =>
      _$TertiaryAttendanceBiometricEnrolmentDtoSerializer();
}

class _$TertiaryAttendanceBiometricEnrolmentDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceBiometricEnrolmentDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceBiometricEnrolmentDto,
    _$TertiaryAttendanceBiometricEnrolmentDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceBiometricEnrolmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceBiometricEnrolmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceBiometricEnrolmentDto object, {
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
    required TertiaryAttendanceBiometricEnrolmentDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceBiometricEnrolmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceBiometricEnrolmentDtoBuilder();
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
