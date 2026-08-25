//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enable_mfa_response_dto.g.dart';

/// EnableMfaResponseDto
///
/// Properties:
/// * [secret] - TOTP shared secret (Base32)
/// * [qrCode] - otpauth QR code as a data URL
/// * [backupCodes] - Single-use recovery codes, shown ONCE. The user must save these — they cannot be retrieved again. Only their hashes are stored server-side.
/// * [message] - Human-readable setup instructions
@BuiltValue()
abstract class EnableMfaResponseDto
    implements Built<EnableMfaResponseDto, EnableMfaResponseDtoBuilder> {
  /// TOTP shared secret (Base32)
  @BuiltValueField(wireName: r'secret')
  String get secret;

  /// otpauth QR code as a data URL
  @BuiltValueField(wireName: r'qrCode')
  String get qrCode;

  /// Single-use recovery codes, shown ONCE. The user must save these — they cannot be retrieved again. Only their hashes are stored server-side.
  @BuiltValueField(wireName: r'backupCodes')
  BuiltList<String> get backupCodes;

  /// Human-readable setup instructions
  @BuiltValueField(wireName: r'message')
  String get message;

  EnableMfaResponseDto._();

  factory EnableMfaResponseDto([void updates(EnableMfaResponseDtoBuilder b)]) =
      _$EnableMfaResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnableMfaResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnableMfaResponseDto> get serializer =>
      _$EnableMfaResponseDtoSerializer();
}

class _$EnableMfaResponseDtoSerializer
    implements PrimitiveSerializer<EnableMfaResponseDto> {
  @override
  final Iterable<Type> types = const [
    EnableMfaResponseDto,
    _$EnableMfaResponseDto,
  ];

  @override
  final String wireName = r'EnableMfaResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnableMfaResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'secret';
    yield serializers.serialize(
      object.secret,
      specifiedType: const FullType(String),
    );
    yield r'qrCode';
    yield serializers.serialize(
      object.qrCode,
      specifiedType: const FullType(String),
    );
    yield r'backupCodes';
    yield serializers.serialize(
      object.backupCodes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnableMfaResponseDto object, {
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
    required EnableMfaResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'secret':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.secret = valueDes;
          break;
        case r'qrCode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.qrCode = valueDes;
          break;
        case r'backupCodes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.backupCodes.replace(valueDes);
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
  EnableMfaResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnableMfaResponseDtoBuilder();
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
