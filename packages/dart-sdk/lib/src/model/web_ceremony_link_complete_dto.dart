//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_link_complete_dto.g.dart';

/// WebCeremonyLinkCompleteDto
///
/// Properties:
/// * [token] - Single-use token from the emailed link fragment: the ceremony link token, or the invitation token an account-setup link carries.
/// * [contactEmail] - Address the invitation was delivered to (required with an invitation token)
/// * [newPassword]
/// * [intentId] - Client intent; a replay of the completed intent returns the first outcome.
@BuiltValue()
abstract class WebCeremonyLinkCompleteDto
    implements
        Built<WebCeremonyLinkCompleteDto, WebCeremonyLinkCompleteDtoBuilder> {
  /// Single-use token from the emailed link fragment: the ceremony link token, or the invitation token an account-setup link carries.
  @BuiltValueField(wireName: r'token')
  String get token;

  /// Address the invitation was delivered to (required with an invitation token)
  @BuiltValueField(wireName: r'contact_email')
  String? get contactEmail;

  @BuiltValueField(wireName: r'new_password')
  String get newPassword;

  /// Client intent; a replay of the completed intent returns the first outcome.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  WebCeremonyLinkCompleteDto._();

  factory WebCeremonyLinkCompleteDto([
    void updates(WebCeremonyLinkCompleteDtoBuilder b),
  ]) = _$WebCeremonyLinkCompleteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyLinkCompleteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyLinkCompleteDto> get serializer =>
      _$WebCeremonyLinkCompleteDtoSerializer();
}

class _$WebCeremonyLinkCompleteDtoSerializer
    implements PrimitiveSerializer<WebCeremonyLinkCompleteDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyLinkCompleteDto,
    _$WebCeremonyLinkCompleteDto,
  ];

  @override
  final String wireName = r'WebCeremonyLinkCompleteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyLinkCompleteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'token';
    yield serializers.serialize(
      object.token,
      specifiedType: const FullType(String),
    );
    if (object.contactEmail != null) {
      yield r'contact_email';
      yield serializers.serialize(
        object.contactEmail,
        specifiedType: const FullType(String),
      );
    }
    yield r'new_password';
    yield serializers.serialize(
      object.newPassword,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebCeremonyLinkCompleteDto object, {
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
    required WebCeremonyLinkCompleteDtoBuilder result,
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
        case r'contact_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contactEmail = valueDes;
          break;
        case r'new_password':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.newPassword = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebCeremonyLinkCompleteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyLinkCompleteDtoBuilder();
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
