//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'document_download_response_dto.g.dart';

/// DocumentDownloadResponseDto
///
/// Properties:
/// * [url]
@BuiltValue()
abstract class DocumentDownloadResponseDto
    implements
        Built<DocumentDownloadResponseDto, DocumentDownloadResponseDtoBuilder> {
  @BuiltValueField(wireName: r'url')
  String get url;

  DocumentDownloadResponseDto._();

  factory DocumentDownloadResponseDto([
    void updates(DocumentDownloadResponseDtoBuilder b),
  ]) = _$DocumentDownloadResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DocumentDownloadResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DocumentDownloadResponseDto> get serializer =>
      _$DocumentDownloadResponseDtoSerializer();
}

class _$DocumentDownloadResponseDtoSerializer
    implements PrimitiveSerializer<DocumentDownloadResponseDto> {
  @override
  final Iterable<Type> types = const [
    DocumentDownloadResponseDto,
    _$DocumentDownloadResponseDto,
  ];

  @override
  final String wireName = r'DocumentDownloadResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DocumentDownloadResponseDto object, {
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
    DocumentDownloadResponseDto object, {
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
    required DocumentDownloadResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  DocumentDownloadResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DocumentDownloadResponseDtoBuilder();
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
