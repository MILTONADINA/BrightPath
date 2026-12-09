//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_ceremony_provider_start_result_dto.g.dart';

/// WebCeremonyProviderStartResultDto
///
/// Properties:
/// * [authorizeUrl] - Provider authorization URL (never issued while disabled).
@BuiltValue()
abstract class WebCeremonyProviderStartResultDto
    implements
        Built<
          WebCeremonyProviderStartResultDto,
          WebCeremonyProviderStartResultDtoBuilder
        > {
  /// Provider authorization URL (never issued while disabled).
  @BuiltValueField(wireName: r'authorize_url')
  String get authorizeUrl;

  WebCeremonyProviderStartResultDto._();

  factory WebCeremonyProviderStartResultDto([
    void updates(WebCeremonyProviderStartResultDtoBuilder b),
  ]) = _$WebCeremonyProviderStartResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebCeremonyProviderStartResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebCeremonyProviderStartResultDto> get serializer =>
      _$WebCeremonyProviderStartResultDtoSerializer();
}

class _$WebCeremonyProviderStartResultDtoSerializer
    implements PrimitiveSerializer<WebCeremonyProviderStartResultDto> {
  @override
  final Iterable<Type> types = const [
    WebCeremonyProviderStartResultDto,
    _$WebCeremonyProviderStartResultDto,
  ];

  @override
  final String wireName = r'WebCeremonyProviderStartResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebCeremonyProviderStartResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'authorize_url';
    yield serializers.serialize(
      object.authorizeUrl,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebCeremonyProviderStartResultDto object, {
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
    required WebCeremonyProviderStartResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'authorize_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorizeUrl = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WebCeremonyProviderStartResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebCeremonyProviderStartResultDtoBuilder();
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
