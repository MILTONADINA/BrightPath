//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_preprincipal_answer_dto.g.dart';

/// BffPreprincipalAnswerDto
///
/// Properties:
/// * [subjectReference] - Opaque per-account subject reference: HMAC-SHA-256 of the account id under a server-held key, base64url without padding.
/// * [csrfToken] - Session-bound CSRF value for unsafe requests (X-BP-CSRF).
@BuiltValue()
abstract class BffPreprincipalAnswerDto
    implements
        Built<BffPreprincipalAnswerDto, BffPreprincipalAnswerDtoBuilder> {
  /// Opaque per-account subject reference: HMAC-SHA-256 of the account id under a server-held key, base64url without padding.
  @BuiltValueField(wireName: r'subjectReference')
  String get subjectReference;

  /// Session-bound CSRF value for unsafe requests (X-BP-CSRF).
  @BuiltValueField(wireName: r'csrfToken')
  String get csrfToken;

  BffPreprincipalAnswerDto._();

  factory BffPreprincipalAnswerDto([
    void updates(BffPreprincipalAnswerDtoBuilder b),
  ]) = _$BffPreprincipalAnswerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffPreprincipalAnswerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffPreprincipalAnswerDto> get serializer =>
      _$BffPreprincipalAnswerDtoSerializer();
}

class _$BffPreprincipalAnswerDtoSerializer
    implements PrimitiveSerializer<BffPreprincipalAnswerDto> {
  @override
  final Iterable<Type> types = const [
    BffPreprincipalAnswerDto,
    _$BffPreprincipalAnswerDto,
  ];

  @override
  final String wireName = r'BffPreprincipalAnswerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffPreprincipalAnswerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'subjectReference';
    yield serializers.serialize(
      object.subjectReference,
      specifiedType: const FullType(String),
    );
    yield r'csrfToken';
    yield serializers.serialize(
      object.csrfToken,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffPreprincipalAnswerDto object, {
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
    required BffPreprincipalAnswerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'subjectReference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectReference = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffPreprincipalAnswerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffPreprincipalAnswerDtoBuilder();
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
