//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/document_response_dto.dart';
import 'package:brightpath_api/src/model/document_page_info_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'document_list_response_dto.g.dart';

/// DocumentListResponseDto
///
/// Properties:
/// * [items]
/// * [pageInfo]
@BuiltValue()
abstract class DocumentListResponseDto
    implements Built<DocumentListResponseDto, DocumentListResponseDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<DocumentResponseDto> get items;

  @BuiltValueField(wireName: r'pageInfo')
  DocumentPageInfoDto get pageInfo;

  DocumentListResponseDto._();

  factory DocumentListResponseDto([
    void updates(DocumentListResponseDtoBuilder b),
  ]) = _$DocumentListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DocumentListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DocumentListResponseDto> get serializer =>
      _$DocumentListResponseDtoSerializer();
}

class _$DocumentListResponseDtoSerializer
    implements PrimitiveSerializer<DocumentListResponseDto> {
  @override
  final Iterable<Type> types = const [
    DocumentListResponseDto,
    _$DocumentListResponseDto,
  ];

  @override
  final String wireName = r'DocumentListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DocumentListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(DocumentResponseDto)]),
    );
    yield r'pageInfo';
    yield serializers.serialize(
      object.pageInfo,
      specifiedType: const FullType(DocumentPageInfoDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DocumentListResponseDto object, {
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
    required DocumentListResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(DocumentResponseDto),
                    ]),
                  )
                  as BuiltList<DocumentResponseDto>;
          result.items.replace(valueDes);
          break;
        case r'pageInfo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DocumentPageInfoDto),
                  )
                  as DocumentPageInfoDto;
          result.pageInfo.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DocumentListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DocumentListResponseDtoBuilder();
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
