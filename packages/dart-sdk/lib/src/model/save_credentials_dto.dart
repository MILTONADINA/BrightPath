//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'save_credentials_dto.g.dart';

/// SaveCredentialsDto
///
/// Properties:
/// * [type] - Integration type (e.g. payment, sms, email)
/// * [provider] - Integration provider (e.g. mpesa, twilio, sendgrid)
/// * [credentials] - Provider-specific credentials object
@BuiltValue()
abstract class SaveCredentialsDto
    implements Built<SaveCredentialsDto, SaveCredentialsDtoBuilder> {
  /// Integration type (e.g. payment, sms, email)
  @BuiltValueField(wireName: r'type')
  String get type;

  /// Integration provider (e.g. mpesa, twilio, sendgrid)
  @BuiltValueField(wireName: r'provider')
  String get provider;

  /// Provider-specific credentials object
  @BuiltValueField(wireName: r'credentials')
  JsonObject get credentials;

  SaveCredentialsDto._();

  factory SaveCredentialsDto([void updates(SaveCredentialsDtoBuilder b)]) =
      _$SaveCredentialsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaveCredentialsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaveCredentialsDto> get serializer =>
      _$SaveCredentialsDtoSerializer();
}

class _$SaveCredentialsDtoSerializer
    implements PrimitiveSerializer<SaveCredentialsDto> {
  @override
  final Iterable<Type> types = const [SaveCredentialsDto, _$SaveCredentialsDto];

  @override
  final String wireName = r'SaveCredentialsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaveCredentialsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(String),
    );
    yield r'credentials';
    yield serializers.serialize(
      object.credentials,
      specifiedType: const FullType(JsonObject),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaveCredentialsDto object, {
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
    required SaveCredentialsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'provider':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provider = valueDes;
          break;
        case r'credentials':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.credentials = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaveCredentialsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaveCredentialsDtoBuilder();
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
