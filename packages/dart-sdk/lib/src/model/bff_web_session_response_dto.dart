//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bff_web_principal_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_web_session_response_dto.g.dart';

/// BffWebSessionResponseDto
///
/// Properties:
/// * [principal]
/// * [csrfToken] - Session-bound value for the X-BP-CSRF header on unsafe requests. Keep in memory only.
/// * [accessExpiresAt] - Verified provider access expiry; refresh before it
/// * [idleExpiresAt] - Idle expiry
/// * [expiresAt] - Absolute expiry
@BuiltValue()
abstract class BffWebSessionResponseDto
    implements
        Built<BffWebSessionResponseDto, BffWebSessionResponseDtoBuilder> {
  @BuiltValueField(wireName: r'principal')
  BffWebPrincipalDto get principal;

  /// Session-bound value for the X-BP-CSRF header on unsafe requests. Keep in memory only.
  @BuiltValueField(wireName: r'csrfToken')
  String get csrfToken;

  /// Verified provider access expiry; refresh before it
  @BuiltValueField(wireName: r'accessExpiresAt')
  DateTime get accessExpiresAt;

  /// Idle expiry
  @BuiltValueField(wireName: r'idleExpiresAt')
  DateTime get idleExpiresAt;

  /// Absolute expiry
  @BuiltValueField(wireName: r'expiresAt')
  DateTime get expiresAt;

  BffWebSessionResponseDto._();

  factory BffWebSessionResponseDto([
    void updates(BffWebSessionResponseDtoBuilder b),
  ]) = _$BffWebSessionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffWebSessionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffWebSessionResponseDto> get serializer =>
      _$BffWebSessionResponseDtoSerializer();
}

class _$BffWebSessionResponseDtoSerializer
    implements PrimitiveSerializer<BffWebSessionResponseDto> {
  @override
  final Iterable<Type> types = const [
    BffWebSessionResponseDto,
    _$BffWebSessionResponseDto,
  ];

  @override
  final String wireName = r'BffWebSessionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffWebSessionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'principal';
    yield serializers.serialize(
      object.principal,
      specifiedType: const FullType(BffWebPrincipalDto),
    );
    yield r'csrfToken';
    yield serializers.serialize(
      object.csrfToken,
      specifiedType: const FullType(String),
    );
    yield r'accessExpiresAt';
    yield serializers.serialize(
      object.accessExpiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'idleExpiresAt';
    yield serializers.serialize(
      object.idleExpiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'expiresAt';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffWebSessionResponseDto object, {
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
    required BffWebSessionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'principal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BffWebPrincipalDto),
                  )
                  as BffWebPrincipalDto;
          result.principal.replace(valueDes);
          break;
        case r'csrfToken':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.csrfToken = valueDes;
          break;
        case r'accessExpiresAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.accessExpiresAt = valueDes;
          break;
        case r'idleExpiresAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.idleExpiresAt = valueDes;
          break;
        case r'expiresAt':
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
  BffWebSessionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffWebSessionResponseDtoBuilder();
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
