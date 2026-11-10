//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolled_mfa_factor_dto.g.dart';

/// EnrolledMfaFactorDto
///
/// Properties:
/// * [factorId]
/// * [qrCode] - Provider QR code (data URI); show once.
/// * [secret] - Provider TOTP secret; show once.
/// * [uri] - otpauth URI; show once.
@BuiltValue()
abstract class EnrolledMfaFactorDto
    implements Built<EnrolledMfaFactorDto, EnrolledMfaFactorDtoBuilder> {
  @BuiltValueField(wireName: r'factorId')
  String get factorId;

  /// Provider QR code (data URI); show once.
  @BuiltValueField(wireName: r'qrCode')
  String get qrCode;

  /// Provider TOTP secret; show once.
  @BuiltValueField(wireName: r'secret')
  String get secret;

  /// otpauth URI; show once.
  @BuiltValueField(wireName: r'uri')
  String get uri;

  EnrolledMfaFactorDto._();

  factory EnrolledMfaFactorDto([void updates(EnrolledMfaFactorDtoBuilder b)]) =
      _$EnrolledMfaFactorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrolledMfaFactorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolledMfaFactorDto> get serializer =>
      _$EnrolledMfaFactorDtoSerializer();
}

class _$EnrolledMfaFactorDtoSerializer
    implements PrimitiveSerializer<EnrolledMfaFactorDto> {
  @override
  final Iterable<Type> types = const [
    EnrolledMfaFactorDto,
    _$EnrolledMfaFactorDto,
  ];

  @override
  final String wireName = r'EnrolledMfaFactorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolledMfaFactorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factorId';
    yield serializers.serialize(
      object.factorId,
      specifiedType: const FullType(String),
    );
    yield r'qrCode';
    yield serializers.serialize(
      object.qrCode,
      specifiedType: const FullType(String),
    );
    yield r'secret';
    yield serializers.serialize(
      object.secret,
      specifiedType: const FullType(String),
    );
    yield r'uri';
    yield serializers.serialize(
      object.uri,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrolledMfaFactorDto object, {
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
    required EnrolledMfaFactorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'factorId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.factorId = valueDes;
          break;
        case r'qrCode':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.qrCode = valueDes;
          break;
        case r'secret':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.secret = valueDes;
          break;
        case r'uri':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.uri = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrolledMfaFactorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolledMfaFactorDtoBuilder();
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
