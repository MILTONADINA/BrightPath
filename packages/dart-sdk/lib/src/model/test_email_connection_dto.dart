//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'test_email_connection_dto.g.dart';

/// TestEmailConnectionDto
///
/// Properties:
/// * [tenantId] - Ignored — tenant derived server-side
/// * [smtpHost] - SMTP host
/// * [smtpPort] - SMTP port
/// * [smtpUsername] - SMTP username
/// * [smtpPassword] - SMTP password
/// * [fromEmail] - From email address
/// * [useTls] - Use STARTTLS
/// * [useSsl] - Use implicit SSL
@BuiltValue()
abstract class TestEmailConnectionDto
    implements Built<TestEmailConnectionDto, TestEmailConnectionDtoBuilder> {
  /// Ignored — tenant derived server-side
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// SMTP host
  @BuiltValueField(wireName: r'smtp_host')
  String? get smtpHost;

  /// SMTP port
  @BuiltValueField(wireName: r'smtp_port')
  num? get smtpPort;

  /// SMTP username
  @BuiltValueField(wireName: r'smtp_username')
  String? get smtpUsername;

  /// SMTP password
  @BuiltValueField(wireName: r'smtp_password')
  String? get smtpPassword;

  /// From email address
  @BuiltValueField(wireName: r'from_email')
  String? get fromEmail;

  /// Use STARTTLS
  @BuiltValueField(wireName: r'use_tls')
  bool? get useTls;

  /// Use implicit SSL
  @BuiltValueField(wireName: r'use_ssl')
  bool? get useSsl;

  TestEmailConnectionDto._();

  factory TestEmailConnectionDto([
    void updates(TestEmailConnectionDtoBuilder b),
  ]) = _$TestEmailConnectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TestEmailConnectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TestEmailConnectionDto> get serializer =>
      _$TestEmailConnectionDtoSerializer();
}

class _$TestEmailConnectionDtoSerializer
    implements PrimitiveSerializer<TestEmailConnectionDto> {
  @override
  final Iterable<Type> types = const [
    TestEmailConnectionDto,
    _$TestEmailConnectionDto,
  ];

  @override
  final String wireName = r'TestEmailConnectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TestEmailConnectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.smtpHost != null) {
      yield r'smtp_host';
      yield serializers.serialize(
        object.smtpHost,
        specifiedType: const FullType(String),
      );
    }
    if (object.smtpPort != null) {
      yield r'smtp_port';
      yield serializers.serialize(
        object.smtpPort,
        specifiedType: const FullType(num),
      );
    }
    if (object.smtpUsername != null) {
      yield r'smtp_username';
      yield serializers.serialize(
        object.smtpUsername,
        specifiedType: const FullType(String),
      );
    }
    if (object.smtpPassword != null) {
      yield r'smtp_password';
      yield serializers.serialize(
        object.smtpPassword,
        specifiedType: const FullType(String),
      );
    }
    if (object.fromEmail != null) {
      yield r'from_email';
      yield serializers.serialize(
        object.fromEmail,
        specifiedType: const FullType(String),
      );
    }
    if (object.useTls != null) {
      yield r'use_tls';
      yield serializers.serialize(
        object.useTls,
        specifiedType: const FullType(bool),
      );
    }
    if (object.useSsl != null) {
      yield r'use_ssl';
      yield serializers.serialize(
        object.useSsl,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TestEmailConnectionDto object, {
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
    required TestEmailConnectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'smtp_host':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.smtpHost = valueDes;
          break;
        case r'smtp_port':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.smtpPort = valueDes;
          break;
        case r'smtp_username':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.smtpUsername = valueDes;
          break;
        case r'smtp_password':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.smtpPassword = valueDes;
          break;
        case r'from_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fromEmail = valueDes;
          break;
        case r'use_tls':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.useTls = valueDes;
          break;
        case r'use_ssl':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.useSsl = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TestEmailConnectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TestEmailConnectionDtoBuilder();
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
