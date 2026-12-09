//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/record_boundaries_message_snapshot_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_messages_send_controller_send_class202_response.g.dart';

/// RecordBoundariesMessagesSendControllerSendClass202Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class RecordBoundariesMessagesSendControllerSendClass202Response
    implements
        Built<
          RecordBoundariesMessagesSendControllerSendClass202Response,
          RecordBoundariesMessagesSendControllerSendClass202ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  RecordBoundariesMessageSnapshotDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  RecordBoundariesMessagesSendControllerSendClass202Response._();

  factory RecordBoundariesMessagesSendControllerSendClass202Response([
    void updates(
      RecordBoundariesMessagesSendControllerSendClass202ResponseBuilder b,
    ),
  ]) = _$RecordBoundariesMessagesSendControllerSendClass202Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecordBoundariesMessagesSendControllerSendClass202ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesMessagesSendControllerSendClass202Response>
  get serializer =>
      _$RecordBoundariesMessagesSendControllerSendClass202ResponseSerializer();
}

class _$RecordBoundariesMessagesSendControllerSendClass202ResponseSerializer
    implements
        PrimitiveSerializer<
          RecordBoundariesMessagesSendControllerSendClass202Response
        > {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesMessagesSendControllerSendClass202Response,
    _$RecordBoundariesMessagesSendControllerSendClass202Response,
  ];

  @override
  final String wireName =
      r'RecordBoundariesMessagesSendControllerSendClass202Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesMessagesSendControllerSendClass202Response object, {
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
      specifiedType: const FullType(RecordBoundariesMessageSnapshotDto),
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
    RecordBoundariesMessagesSendControllerSendClass202Response object, {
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
    required RecordBoundariesMessagesSendControllerSendClass202ResponseBuilder
    result,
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
                      RecordBoundariesMessageSnapshotDto,
                    ),
                  )
                  as RecordBoundariesMessageSnapshotDto;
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
  RecordBoundariesMessagesSendControllerSendClass202Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        RecordBoundariesMessagesSendControllerSendClass202ResponseBuilder();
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
