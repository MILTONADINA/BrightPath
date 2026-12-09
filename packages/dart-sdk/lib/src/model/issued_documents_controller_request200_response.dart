//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/file_issuance_document_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'issued_documents_controller_request200_response.g.dart';

/// IssuedDocumentsControllerRequest200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class IssuedDocumentsControllerRequest200Response
    implements
        Built<
          IssuedDocumentsControllerRequest200Response,
          IssuedDocumentsControllerRequest200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  FileIssuanceDocumentResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  IssuedDocumentsControllerRequest200Response._();

  factory IssuedDocumentsControllerRequest200Response([
    void updates(IssuedDocumentsControllerRequest200ResponseBuilder b),
  ]) = _$IssuedDocumentsControllerRequest200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IssuedDocumentsControllerRequest200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IssuedDocumentsControllerRequest200Response>
  get serializer => _$IssuedDocumentsControllerRequest200ResponseSerializer();
}

class _$IssuedDocumentsControllerRequest200ResponseSerializer
    implements
        PrimitiveSerializer<IssuedDocumentsControllerRequest200Response> {
  @override
  final Iterable<Type> types = const [
    IssuedDocumentsControllerRequest200Response,
    _$IssuedDocumentsControllerRequest200Response,
  ];

  @override
  final String wireName = r'IssuedDocumentsControllerRequest200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IssuedDocumentsControllerRequest200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(FileIssuanceDocumentResponseDto),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IssuedDocumentsControllerRequest200Response object, {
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
    required IssuedDocumentsControllerRequest200ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FileIssuanceDocumentResponseDto,
                    ),
                  )
                  as FileIssuanceDocumentResponseDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IssuedDocumentsControllerRequest200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IssuedDocumentsControllerRequest200ResponseBuilder();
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
