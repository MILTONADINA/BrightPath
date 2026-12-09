//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/record_boundary_writeoff_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_writeoff_controller_list200_response.g.dart';

/// RecordBoundaryWriteoffControllerList200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class RecordBoundaryWriteoffControllerList200Response
    implements
        Built<
          RecordBoundaryWriteoffControllerList200Response,
          RecordBoundaryWriteoffControllerList200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  RecordBoundaryWriteoffPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  RecordBoundaryWriteoffControllerList200Response._();

  factory RecordBoundaryWriteoffControllerList200Response([
    void updates(RecordBoundaryWriteoffControllerList200ResponseBuilder b),
  ]) = _$RecordBoundaryWriteoffControllerList200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecordBoundaryWriteoffControllerList200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryWriteoffControllerList200Response>
  get serializer =>
      _$RecordBoundaryWriteoffControllerList200ResponseSerializer();
}

class _$RecordBoundaryWriteoffControllerList200ResponseSerializer
    implements
        PrimitiveSerializer<RecordBoundaryWriteoffControllerList200Response> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryWriteoffControllerList200Response,
    _$RecordBoundaryWriteoffControllerList200Response,
  ];

  @override
  final String wireName = r'RecordBoundaryWriteoffControllerList200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryWriteoffControllerList200Response object, {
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
      specifiedType: const FullType(RecordBoundaryWriteoffPageDto),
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
    RecordBoundaryWriteoffControllerList200Response object, {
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
    required RecordBoundaryWriteoffControllerList200ResponseBuilder result,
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
                      RecordBoundaryWriteoffPageDto,
                    ),
                  )
                  as RecordBoundaryWriteoffPageDto;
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
  RecordBoundaryWriteoffControllerList200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryWriteoffControllerList200ResponseBuilder();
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
