//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/file_issuance_document_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_issuance_document_list_response_dto.g.dart';

/// FileIssuanceDocumentListResponseDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class FileIssuanceDocumentListResponseDto
    implements
        Built<
          FileIssuanceDocumentListResponseDto,
          FileIssuanceDocumentListResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<FileIssuanceDocumentResponseDto> get items;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  FileIssuanceDocumentListResponseDto._();

  factory FileIssuanceDocumentListResponseDto([
    void updates(FileIssuanceDocumentListResponseDtoBuilder b),
  ]) = _$FileIssuanceDocumentListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileIssuanceDocumentListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileIssuanceDocumentListResponseDto> get serializer =>
      _$FileIssuanceDocumentListResponseDtoSerializer();
}

class _$FileIssuanceDocumentListResponseDtoSerializer
    implements PrimitiveSerializer<FileIssuanceDocumentListResponseDto> {
  @override
  final Iterable<Type> types = const [
    FileIssuanceDocumentListResponseDto,
    _$FileIssuanceDocumentListResponseDto,
  ];

  @override
  final String wireName = r'FileIssuanceDocumentListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileIssuanceDocumentListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(FileIssuanceDocumentResponseDto),
      ]),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    FileIssuanceDocumentListResponseDto object, {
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
    required FileIssuanceDocumentListResponseDtoBuilder result,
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
                      FullType(FileIssuanceDocumentResponseDto),
                    ]),
                  )
                  as BuiltList<FileIssuanceDocumentResponseDto>;
          result.items.replace(valueDes);
          break;
        case r'nextCursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FileIssuanceDocumentListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileIssuanceDocumentListResponseDtoBuilder();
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
