//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_biometric_match_view_dto.g.dart';

/// TertiaryAttendanceBiometricMatchViewDto
///
/// Properties:
/// * [commitsAttendance]
/// * [retainEvidence]
/// * [reject]
/// * [reason]
@BuiltValue()
abstract class TertiaryAttendanceBiometricMatchViewDto
    implements
        Built<
          TertiaryAttendanceBiometricMatchViewDto,
          TertiaryAttendanceBiometricMatchViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'commits_attendance')
  bool get commitsAttendance;

  @BuiltValueField(wireName: r'retain_evidence')
  bool get retainEvidence;

  @BuiltValueField(wireName: r'reject')
  bool get reject;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  TertiaryAttendanceBiometricMatchViewDto._();

  factory TertiaryAttendanceBiometricMatchViewDto([
    void updates(TertiaryAttendanceBiometricMatchViewDtoBuilder b),
  ]) = _$TertiaryAttendanceBiometricMatchViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceBiometricMatchViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceBiometricMatchViewDto> get serializer =>
      _$TertiaryAttendanceBiometricMatchViewDtoSerializer();
}

class _$TertiaryAttendanceBiometricMatchViewDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceBiometricMatchViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceBiometricMatchViewDto,
    _$TertiaryAttendanceBiometricMatchViewDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceBiometricMatchViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceBiometricMatchViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'commits_attendance';
    yield serializers.serialize(
      object.commitsAttendance,
      specifiedType: const FullType(bool),
    );
    yield r'retain_evidence';
    yield serializers.serialize(
      object.retainEvidence,
      specifiedType: const FullType(bool),
    );
    yield r'reject';
    yield serializers.serialize(
      object.reject,
      specifiedType: const FullType(bool),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceBiometricMatchViewDto object, {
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
    required TertiaryAttendanceBiometricMatchViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'commits_attendance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.commitsAttendance = valueDes;
          break;
        case r'retain_evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.retainEvidence = valueDes;
          break;
        case r'reject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reject = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
  TertiaryAttendanceBiometricMatchViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceBiometricMatchViewDtoBuilder();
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
