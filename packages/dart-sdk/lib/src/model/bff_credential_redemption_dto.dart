//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_credential_redemption_dto.g.dart';

/// BffCredentialRedemptionDto
///
/// Properties:
/// * [token] - Single-use token from the emailed link fragment (never a path or query)
/// * [password]
@BuiltValue()
abstract class BffCredentialRedemptionDto
    implements
        Built<BffCredentialRedemptionDto, BffCredentialRedemptionDtoBuilder> {
  /// Single-use token from the emailed link fragment (never a path or query)
  @BuiltValueField(wireName: r'token')
  String get token;

  @BuiltValueField(wireName: r'password')
  String get password;

  BffCredentialRedemptionDto._();

  factory BffCredentialRedemptionDto([
    void updates(BffCredentialRedemptionDtoBuilder b),
  ]) = _$BffCredentialRedemptionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffCredentialRedemptionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffCredentialRedemptionDto> get serializer =>
      _$BffCredentialRedemptionDtoSerializer();
}

class _$BffCredentialRedemptionDtoSerializer
    implements PrimitiveSerializer<BffCredentialRedemptionDto> {
  @override
  final Iterable<Type> types = const [
    BffCredentialRedemptionDto,
    _$BffCredentialRedemptionDto,
  ];

  @override
  final String wireName = r'BffCredentialRedemptionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffCredentialRedemptionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'token';
    yield serializers.serialize(
      object.token,
      specifiedType: const FullType(String),
    );
    yield r'password';
    yield serializers.serialize(
      object.password,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffCredentialRedemptionDto object, {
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
    required BffCredentialRedemptionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'token':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.token = valueDes;
          break;
        case r'password':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.password = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffCredentialRedemptionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffCredentialRedemptionDtoBuilder();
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
