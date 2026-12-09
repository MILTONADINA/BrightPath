//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/durable_process_read_envelope_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'files_management_controller_get_file200_response.g.dart';

/// FilesManagementControllerGetFile200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class FilesManagementControllerGetFile200Response
    implements
        Built<
          FilesManagementControllerGetFile200Response,
          FilesManagementControllerGetFile200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  DurableProcessReadEnvelopeDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  FilesManagementControllerGetFile200Response._();

  factory FilesManagementControllerGetFile200Response([
    void updates(FilesManagementControllerGetFile200ResponseBuilder b),
  ]) = _$FilesManagementControllerGetFile200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FilesManagementControllerGetFile200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FilesManagementControllerGetFile200Response>
  get serializer => _$FilesManagementControllerGetFile200ResponseSerializer();
}

class _$FilesManagementControllerGetFile200ResponseSerializer
    implements
        PrimitiveSerializer<FilesManagementControllerGetFile200Response> {
  @override
  final Iterable<Type> types = const [
    FilesManagementControllerGetFile200Response,
    _$FilesManagementControllerGetFile200Response,
  ];

  @override
  final String wireName = r'FilesManagementControllerGetFile200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FilesManagementControllerGetFile200Response object, {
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
      specifiedType: const FullType(DurableProcessReadEnvelopeDto),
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
    FilesManagementControllerGetFile200Response object, {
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
    required FilesManagementControllerGetFile200ResponseBuilder result,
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
                      DurableProcessReadEnvelopeDto,
                    ),
                  )
                  as DurableProcessReadEnvelopeDto;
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
  FilesManagementControllerGetFile200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FilesManagementControllerGetFile200ResponseBuilder();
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
