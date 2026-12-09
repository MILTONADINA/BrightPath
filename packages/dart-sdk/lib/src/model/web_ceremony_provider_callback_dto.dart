//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_provider_callback_dto.g.dart';

/// WebCeremonyProviderCallbackDto
///
/// Properties:
/// * [ceremony]
/// * [state]
/// * [code]
/// * [redirect]
@BuiltValue()
abstract class WebCeremonyProviderCallbackDto
    implements
        Built<
          WebCeremonyProviderCallbackDto,
          WebCeremonyProviderCallbackDtoBuilder
        > {
  @BuiltValueField(wireName: r'ceremony')
  WebCeremonyProviderCallbackDtoCeremonyEnum get ceremony;
  // enum ceremonyEnum {  OAUTH,  PASSKEY,  MAGIC_LINK,  OTP,  };

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'redirect')
  String get redirect;

  WebCeremonyProviderCallbackDto._();

  factory WebCeremonyProviderCallbackDto([
    void updates(WebCeremonyProviderCallbackDtoBuilder b),
  ]) = _$WebCeremonyProviderCallbackDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyProviderCallbackDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyProviderCallbackDto> get serializer =>
      _$WebCeremonyProviderCallbackDtoSerializer();
}

class _$WebCeremonyProviderCallbackDtoSerializer
    implements PrimitiveSerializer<WebCeremonyProviderCallbackDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyProviderCallbackDto,
    _$WebCeremonyProviderCallbackDto,
  ];

  @override
  final String wireName = r'WebCeremonyProviderCallbackDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyProviderCallbackDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'ceremony';
    yield serializers.serialize(
      object.ceremony,
      specifiedType: const FullType(WebCeremonyProviderCallbackDtoCeremonyEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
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
    WebCeremonyProviderCallbackDto object, {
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
    required WebCeremonyProviderCallbackDtoBuilder result,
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
                      WebCeremonyProviderCallbackDtoCeremonyEnum,
                    ),
                  )
                  as WebCeremonyProviderCallbackDtoCeremonyEnum;
          result.ceremony = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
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
  WebCeremonyProviderCallbackDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyProviderCallbackDtoBuilder();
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

class WebCeremonyProviderCallbackDtoCeremonyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OAUTH')
  static const WebCeremonyProviderCallbackDtoCeremonyEnum OAUTH =
      _$webCeremonyProviderCallbackDtoCeremonyEnum_OAUTH;
  @BuiltValueEnumConst(wireName: r'PASSKEY')
  static const WebCeremonyProviderCallbackDtoCeremonyEnum PASSKEY =
      _$webCeremonyProviderCallbackDtoCeremonyEnum_PASSKEY;
  @BuiltValueEnumConst(wireName: r'MAGIC_LINK')
  static const WebCeremonyProviderCallbackDtoCeremonyEnum MAGIC_LINK =
      _$webCeremonyProviderCallbackDtoCeremonyEnum_MAGIC_LINK;
  @BuiltValueEnumConst(wireName: r'OTP')
  static const WebCeremonyProviderCallbackDtoCeremonyEnum OTP =
      _$webCeremonyProviderCallbackDtoCeremonyEnum_OTP;

  static Serializer<WebCeremonyProviderCallbackDtoCeremonyEnum>
  get serializer => _$webCeremonyProviderCallbackDtoCeremonyEnumSerializer;

  const WebCeremonyProviderCallbackDtoCeremonyEnum._(String name) : super(name);

  static BuiltSet<WebCeremonyProviderCallbackDtoCeremonyEnum> get values =>
      _$webCeremonyProviderCallbackDtoCeremonyEnumValues;
  static WebCeremonyProviderCallbackDtoCeremonyEnum valueOf(String name) =>
      _$webCeremonyProviderCallbackDtoCeremonyEnumValueOf(name);
}
