//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_biometric_match_dto.g.dart';

/// TertiaryAttendanceBiometricMatchDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
/// * [sessionId]
/// * [learnerId]
/// * [matched] - Device-reported match result; evidence only, never a decision
@BuiltValue()
abstract class TertiaryAttendanceBiometricMatchDto
    implements
        Built<
          TertiaryAttendanceBiometricMatchDto,
          TertiaryAttendanceBiometricMatchDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Device-reported match result; evidence only, never a decision
  @BuiltValueField(wireName: r'matched')
  bool get matched;

  TertiaryAttendanceBiometricMatchDto._();

  factory TertiaryAttendanceBiometricMatchDto([
    void updates(TertiaryAttendanceBiometricMatchDtoBuilder b),
  ]) = _$TertiaryAttendanceBiometricMatchDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceBiometricMatchDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceBiometricMatchDto> get serializer =>
      _$TertiaryAttendanceBiometricMatchDtoSerializer();
}

class _$TertiaryAttendanceBiometricMatchDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceBiometricMatchDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceBiometricMatchDto,
    _$TertiaryAttendanceBiometricMatchDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceBiometricMatchDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceBiometricMatchDto object, {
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
    yield r'session_id';
    yield serializers.serialize(
      object.sessionId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'matched';
    yield serializers.serialize(
      object.matched,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceBiometricMatchDto object, {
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
    required TertiaryAttendanceBiometricMatchDtoBuilder result,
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
        case r'session_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionId = valueDes;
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
        case r'matched':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.matched = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceBiometricMatchDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceBiometricMatchDtoBuilder();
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
