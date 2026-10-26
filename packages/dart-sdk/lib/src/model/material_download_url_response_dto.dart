//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'material_download_url_response_dto.g.dart';

/// MaterialDownloadUrlResponseDto
///
/// Properties:
/// * [url] - Short-lived signed download URL
@BuiltValue()
abstract class MaterialDownloadUrlResponseDto
    implements
        Built<
          MaterialDownloadUrlResponseDto,
          MaterialDownloadUrlResponseDtoBuilder
        > {
  /// Short-lived signed download URL
  @BuiltValueField(wireName: r'url')
  String get url;

  MaterialDownloadUrlResponseDto._();

  factory MaterialDownloadUrlResponseDto([
    void updates(MaterialDownloadUrlResponseDtoBuilder b),
  ]) = _$MaterialDownloadUrlResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MaterialDownloadUrlResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MaterialDownloadUrlResponseDto> get serializer =>
      _$MaterialDownloadUrlResponseDtoSerializer();
}

class _$MaterialDownloadUrlResponseDtoSerializer
    implements PrimitiveSerializer<MaterialDownloadUrlResponseDto> {
  @override
  final Iterable<Type> types = const [
    MaterialDownloadUrlResponseDto,
    _$MaterialDownloadUrlResponseDto,
  ];

  @override
  final String wireName = r'MaterialDownloadUrlResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MaterialDownloadUrlResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'url';
    yield serializers.serialize(
      object.url,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MaterialDownloadUrlResponseDto object, {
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
    required MaterialDownloadUrlResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'url':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.url = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MaterialDownloadUrlResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MaterialDownloadUrlResponseDtoBuilder();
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
