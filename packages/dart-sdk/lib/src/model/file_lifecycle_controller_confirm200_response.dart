//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/durable_process_confirm_file_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_lifecycle_controller_confirm200_response.g.dart';

/// FileLifecycleControllerConfirm200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class FileLifecycleControllerConfirm200Response
    implements
        Built<
          FileLifecycleControllerConfirm200Response,
          FileLifecycleControllerConfirm200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  DurableProcessConfirmFileResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  FileLifecycleControllerConfirm200Response._();

  factory FileLifecycleControllerConfirm200Response([
    void updates(FileLifecycleControllerConfirm200ResponseBuilder b),
  ]) = _$FileLifecycleControllerConfirm200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileLifecycleControllerConfirm200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileLifecycleControllerConfirm200Response> get serializer =>
      _$FileLifecycleControllerConfirm200ResponseSerializer();
}

class _$FileLifecycleControllerConfirm200ResponseSerializer
    implements PrimitiveSerializer<FileLifecycleControllerConfirm200Response> {
  @override
  final Iterable<Type> types = const [
    FileLifecycleControllerConfirm200Response,
    _$FileLifecycleControllerConfirm200Response,
  ];

  @override
  final String wireName = r'FileLifecycleControllerConfirm200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileLifecycleControllerConfirm200Response object, {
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
      specifiedType: const FullType(DurableProcessConfirmFileResponseDto),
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
    FileLifecycleControllerConfirm200Response object, {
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
    required FileLifecycleControllerConfirm200ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DurableProcessConfirmFileResponseDto),
          ) as DurableProcessConfirmFileResponseDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BrightPathResponseMeta),
          ) as BrightPathResponseMeta;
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
  FileLifecycleControllerConfirm200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileLifecycleControllerConfirm200ResponseBuilder();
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
