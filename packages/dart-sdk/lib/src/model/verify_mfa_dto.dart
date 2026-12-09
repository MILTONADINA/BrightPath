//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'verify_mfa_dto.g.dart';

/// VerifyMfaDto
///
/// Properties:
/// * [code] - TOTP code from the authenticator app, OR a single-use backup recovery code
@BuiltValue()
abstract class VerifyMfaDto
    implements Built<VerifyMfaDto, VerifyMfaDtoBuilder> {
  /// TOTP code from the authenticator app, OR a single-use backup recovery code
  @BuiltValueField(wireName: r'code')
  String get code;

  VerifyMfaDto._();

  factory VerifyMfaDto([void updates(VerifyMfaDtoBuilder b)]) = _$VerifyMfaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VerifyMfaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VerifyMfaDto> get serializer => _$VerifyMfaDtoSerializer();
}

class _$VerifyMfaDtoSerializer implements PrimitiveSerializer<VerifyMfaDto> {
  @override
  final Iterable<Type> types = const [VerifyMfaDto, _$VerifyMfaDto];

  @override
  final String wireName = r'VerifyMfaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VerifyMfaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    VerifyMfaDto object, {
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
    required VerifyMfaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VerifyMfaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VerifyMfaDtoBuilder();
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
