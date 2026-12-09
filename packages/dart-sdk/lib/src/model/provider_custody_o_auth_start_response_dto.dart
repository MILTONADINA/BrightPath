//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_custody_o_auth_start_response_dto.g.dart';

/// ProviderCustodyOAuthStartResponseDto
///
/// Properties:
/// * [redirectUrl] - Provider authorization redirect only
/// * [expiresAt]
@BuiltValue()
abstract class ProviderCustodyOAuthStartResponseDto
    implements
        Built<
          ProviderCustodyOAuthStartResponseDto,
          ProviderCustodyOAuthStartResponseDtoBuilder
        > {
  /// Provider authorization redirect only
  @BuiltValueField(wireName: r'redirect_url')
  String get redirectUrl;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  ProviderCustodyOAuthStartResponseDto._();

  factory ProviderCustodyOAuthStartResponseDto([
    void updates(ProviderCustodyOAuthStartResponseDtoBuilder b),
  ]) = _$ProviderCustodyOAuthStartResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderCustodyOAuthStartResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderCustodyOAuthStartResponseDto> get serializer =>
      _$ProviderCustodyOAuthStartResponseDtoSerializer();
}

class _$ProviderCustodyOAuthStartResponseDtoSerializer
    implements PrimitiveSerializer<ProviderCustodyOAuthStartResponseDto> {
  @override
  final Iterable<Type> types = const [
    ProviderCustodyOAuthStartResponseDto,
    _$ProviderCustodyOAuthStartResponseDto,
  ];

  @override
  final String wireName = r'ProviderCustodyOAuthStartResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderCustodyOAuthStartResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'redirect_url';
    yield serializers.serialize(
      object.redirectUrl,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderCustodyOAuthStartResponseDto object, {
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
    required ProviderCustodyOAuthStartResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'redirect_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.redirectUrl = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderCustodyOAuthStartResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderCustodyOAuthStartResponseDtoBuilder();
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
