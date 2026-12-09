//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_issuance_document_request_dto.g.dart';

/// FileIssuanceDocumentRequestDto
///
/// Properties:
/// * [organizationId] - Operational school leaf
/// * [intentId] - Client intent; a replay returns the same issue
/// * [purpose]
/// * [subjectId] - Subject record of the document
/// * [locale]
/// * [supersedesId] - Prior issue this corrects
@BuiltValue()
abstract class FileIssuanceDocumentRequestDto
    implements
        Built<
          FileIssuanceDocumentRequestDto,
          FileIssuanceDocumentRequestDtoBuilder
        > {
  /// Operational school leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent; a replay returns the same issue
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  /// Subject record of the document
  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'locale')
  String get locale;

  /// Prior issue this corrects
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  FileIssuanceDocumentRequestDto._();

  factory FileIssuanceDocumentRequestDto([
    void updates(FileIssuanceDocumentRequestDtoBuilder b),
  ]) = _$FileIssuanceDocumentRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileIssuanceDocumentRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileIssuanceDocumentRequestDto> get serializer =>
      _$FileIssuanceDocumentRequestDtoSerializer();
}

class _$FileIssuanceDocumentRequestDtoSerializer
    implements PrimitiveSerializer<FileIssuanceDocumentRequestDto> {
  @override
  final Iterable<Type> types = const [
    FileIssuanceDocumentRequestDto,
    _$FileIssuanceDocumentRequestDto,
  ];

  @override
  final String wireName = r'FileIssuanceDocumentRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileIssuanceDocumentRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'locale';
    yield serializers.serialize(
      object.locale,
      specifiedType: const FullType(String),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FileIssuanceDocumentRequestDto object, {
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
    required FileIssuanceDocumentRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
          break;
        case r'locale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locale = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FileIssuanceDocumentRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileIssuanceDocumentRequestDtoBuilder();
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
