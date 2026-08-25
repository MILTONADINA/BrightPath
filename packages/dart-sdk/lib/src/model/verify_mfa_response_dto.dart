//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'verify_mfa_response_dto.g.dart';

/// VerifyMfaResponseDto
///
/// Properties:
/// * [valid] - Whether the supplied code was accepted
/// * [method] - Set to \"backup_code\" when a recovery code (not TOTP) matched
/// * [backupCodesRemaining] - Remaining unused backup codes after a backup-code match
/// * [message] - Diagnostic message when not valid
@BuiltValue()
abstract class VerifyMfaResponseDto
    implements Built<VerifyMfaResponseDto, VerifyMfaResponseDtoBuilder> {
  /// Whether the supplied code was accepted
  @BuiltValueField(wireName: r'valid')
  bool get valid;

  /// Set to \"backup_code\" when a recovery code (not TOTP) matched
  @BuiltValueField(wireName: r'method')
  String? get method;

  /// Remaining unused backup codes after a backup-code match
  @BuiltValueField(wireName: r'backupCodesRemaining')
  num? get backupCodesRemaining;

  /// Diagnostic message when not valid
  @BuiltValueField(wireName: r'message')
  String? get message;

  VerifyMfaResponseDto._();

  factory VerifyMfaResponseDto([void updates(VerifyMfaResponseDtoBuilder b)]) =
      _$VerifyMfaResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VerifyMfaResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VerifyMfaResponseDto> get serializer =>
      _$VerifyMfaResponseDtoSerializer();
}

class _$VerifyMfaResponseDtoSerializer
    implements PrimitiveSerializer<VerifyMfaResponseDto> {
  @override
  final Iterable<Type> types = const [
    VerifyMfaResponseDto,
    _$VerifyMfaResponseDto,
  ];

  @override
  final String wireName = r'VerifyMfaResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VerifyMfaResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'valid';
    yield serializers.serialize(
      object.valid,
      specifiedType: const FullType(bool),
    );
    if (object.method != null) {
      yield r'method';
      yield serializers.serialize(
        object.method,
        specifiedType: const FullType(String),
      );
    }
    if (object.backupCodesRemaining != null) {
      yield r'backupCodesRemaining';
      yield serializers.serialize(
        object.backupCodesRemaining,
        specifiedType: const FullType(num),
      );
    }
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    VerifyMfaResponseDto object, {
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
    required VerifyMfaResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'valid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.valid = valueDes;
          break;
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.method = valueDes;
          break;
        case r'backupCodesRemaining':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.backupCodesRemaining = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VerifyMfaResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VerifyMfaResponseDtoBuilder();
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
