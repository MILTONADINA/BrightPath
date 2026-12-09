//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_consent_dto.g.dart';

/// CreateConsentDto
///
/// Properties:
/// * [userId] - User identifier
/// * [consentType] - Type of consent (e.g. marketing, analytics)
/// * [granted] - Whether the consent is granted
@BuiltValue()
abstract class CreateConsentDto
    implements Built<CreateConsentDto, CreateConsentDtoBuilder> {
  /// User identifier
  @BuiltValueField(wireName: r'userId')
  String get userId;

  /// Type of consent (e.g. marketing, analytics)
  @BuiltValueField(wireName: r'consentType')
  String get consentType;

  /// Whether the consent is granted
  @BuiltValueField(wireName: r'granted')
  bool get granted;

  CreateConsentDto._();

  factory CreateConsentDto([void updates(CreateConsentDtoBuilder b)]) =
      _$CreateConsentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateConsentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateConsentDto> get serializer =>
      _$CreateConsentDtoSerializer();
}

class _$CreateConsentDtoSerializer
    implements PrimitiveSerializer<CreateConsentDto> {
  @override
  final Iterable<Type> types = const [CreateConsentDto, _$CreateConsentDto];

  @override
  final String wireName = r'CreateConsentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateConsentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'userId';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'consentType';
    yield serializers.serialize(
      object.consentType,
      specifiedType: const FullType(String),
    );
    yield r'granted';
    yield serializers.serialize(
      object.granted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateConsentDto object, {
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
    required CreateConsentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'consentType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.consentType = valueDes;
          break;
        case r'granted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.granted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateConsentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateConsentDtoBuilder();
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
