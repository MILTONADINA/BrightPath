//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/transcript_minimized_document_fields_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_minimized_document_response_dto.g.dart';

/// TranscriptMinimizedDocumentResponseDto
///
/// Properties:
/// * [issuerId]
/// * [schemaVersion]
/// * [document]
/// * [omittedFields] - Requested field names the approved schema did not allow
@BuiltValue()
abstract class TranscriptMinimizedDocumentResponseDto
    implements
        Built<
          TranscriptMinimizedDocumentResponseDto,
          TranscriptMinimizedDocumentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  @BuiltValueField(wireName: r'schema_version')
  num get schemaVersion;

  @BuiltValueField(wireName: r'document')
  TranscriptMinimizedDocumentFieldsResponseDto get document;

  /// Requested field names the approved schema did not allow
  @BuiltValueField(wireName: r'omitted_fields')
  BuiltList<String> get omittedFields;

  TranscriptMinimizedDocumentResponseDto._();

  factory TranscriptMinimizedDocumentResponseDto([
    void updates(TranscriptMinimizedDocumentResponseDtoBuilder b),
  ]) = _$TranscriptMinimizedDocumentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptMinimizedDocumentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptMinimizedDocumentResponseDto> get serializer =>
      _$TranscriptMinimizedDocumentResponseDtoSerializer();
}

class _$TranscriptMinimizedDocumentResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptMinimizedDocumentResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptMinimizedDocumentResponseDto,
    _$TranscriptMinimizedDocumentResponseDto,
  ];

  @override
  final String wireName = r'TranscriptMinimizedDocumentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptMinimizedDocumentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'issuer_id';
    yield serializers.serialize(
      object.issuerId,
      specifiedType: const FullType(String),
    );
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(num),
    );
    yield r'document';
    yield serializers.serialize(
      object.document,
      specifiedType: const FullType(
        TranscriptMinimizedDocumentFieldsResponseDto,
      ),
    );
    yield r'omitted_fields';
    yield serializers.serialize(
      object.omittedFields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptMinimizedDocumentResponseDto object, {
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
    required TranscriptMinimizedDocumentResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'issuer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuerId = valueDes;
          break;
        case r'schema_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.schemaVersion = valueDes;
          break;
        case r'document':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptMinimizedDocumentFieldsResponseDto,
                    ),
                  )
                  as TranscriptMinimizedDocumentFieldsResponseDto;
          result.document.replace(valueDes);
          break;
        case r'omitted_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.omittedFields.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptMinimizedDocumentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptMinimizedDocumentResponseDtoBuilder();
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
