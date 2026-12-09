//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_provider_start_dto.g.dart';

/// WebCeremonyProviderStartDto
///
/// Properties:
/// * [ceremony]
/// * [redirect] - Portal-relative return path.
@BuiltValue()
abstract class WebCeremonyProviderStartDto
    implements
        Built<WebCeremonyProviderStartDto, WebCeremonyProviderStartDtoBuilder> {
  @BuiltValueField(wireName: r'ceremony')
  WebCeremonyProviderStartDtoCeremonyEnum get ceremony;
  // enum ceremonyEnum {  OAUTH,  PASSKEY,  MAGIC_LINK,  OTP,  };

  /// Portal-relative return path.
  @BuiltValueField(wireName: r'redirect')
  String get redirect;

  WebCeremonyProviderStartDto._();

  factory WebCeremonyProviderStartDto([
    void updates(WebCeremonyProviderStartDtoBuilder b),
  ]) = _$WebCeremonyProviderStartDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyProviderStartDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyProviderStartDto> get serializer =>
      _$WebCeremonyProviderStartDtoSerializer();
}

class _$WebCeremonyProviderStartDtoSerializer
    implements PrimitiveSerializer<WebCeremonyProviderStartDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyProviderStartDto,
    _$WebCeremonyProviderStartDto,
  ];

  @override
  final String wireName = r'WebCeremonyProviderStartDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyProviderStartDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'ceremony';
    yield serializers.serialize(
      object.ceremony,
      specifiedType: const FullType(WebCeremonyProviderStartDtoCeremonyEnum),
    );
    yield r'redirect';
    yield serializers.serialize(
      object.redirect,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebCeremonyProviderStartDto object, {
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
    required WebCeremonyProviderStartDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'ceremony':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WebCeremonyProviderStartDtoCeremonyEnum,
                    ),
                  )
                  as WebCeremonyProviderStartDtoCeremonyEnum;
          result.ceremony = valueDes;
          break;
        case r'redirect':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.redirect = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebCeremonyProviderStartDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyProviderStartDtoBuilder();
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

class WebCeremonyProviderStartDtoCeremonyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OAUTH')
  static const WebCeremonyProviderStartDtoCeremonyEnum OAUTH =
      _$webCeremonyProviderStartDtoCeremonyEnum_OAUTH;
  @BuiltValueEnumConst(wireName: r'PASSKEY')
  static const WebCeremonyProviderStartDtoCeremonyEnum PASSKEY =
      _$webCeremonyProviderStartDtoCeremonyEnum_PASSKEY;
  @BuiltValueEnumConst(wireName: r'MAGIC_LINK')
  static const WebCeremonyProviderStartDtoCeremonyEnum MAGIC_LINK =
      _$webCeremonyProviderStartDtoCeremonyEnum_MAGIC_LINK;
  @BuiltValueEnumConst(wireName: r'OTP')
  static const WebCeremonyProviderStartDtoCeremonyEnum OTP =
      _$webCeremonyProviderStartDtoCeremonyEnum_OTP;

  static Serializer<WebCeremonyProviderStartDtoCeremonyEnum> get serializer =>
      _$webCeremonyProviderStartDtoCeremonyEnumSerializer;

  const WebCeremonyProviderStartDtoCeremonyEnum._(String name) : super(name);

  static BuiltSet<WebCeremonyProviderStartDtoCeremonyEnum> get values =>
      _$webCeremonyProviderStartDtoCeremonyEnumValues;
  static WebCeremonyProviderStartDtoCeremonyEnum valueOf(String name) =>
      _$webCeremonyProviderStartDtoCeremonyEnumValueOf(name);
}
