//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/transport_route_stop_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_route_stops_controller_add_route_stop201_response.g.dart';

/// TransportRouteStopsControllerAddRouteStop201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TransportRouteStopsControllerAddRouteStop201Response
    implements
        Built<
          TransportRouteStopsControllerAddRouteStop201Response,
          TransportRouteStopsControllerAddRouteStop201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TransportRouteStopRowDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TransportRouteStopsControllerAddRouteStop201Response._();

  factory TransportRouteStopsControllerAddRouteStop201Response([
    void updates(TransportRouteStopsControllerAddRouteStop201ResponseBuilder b),
  ]) = _$TransportRouteStopsControllerAddRouteStop201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TransportRouteStopsControllerAddRouteStop201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportRouteStopsControllerAddRouteStop201Response>
  get serializer =>
      _$TransportRouteStopsControllerAddRouteStop201ResponseSerializer();
}

class _$TransportRouteStopsControllerAddRouteStop201ResponseSerializer
    implements
        PrimitiveSerializer<
          TransportRouteStopsControllerAddRouteStop201Response
        > {
  @override
  final Iterable<Type> types = const [
    TransportRouteStopsControllerAddRouteStop201Response,
    _$TransportRouteStopsControllerAddRouteStop201Response,
  ];

  @override
  final String wireName =
      r'TransportRouteStopsControllerAddRouteStop201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportRouteStopsControllerAddRouteStop201Response object, {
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
      specifiedType: const FullType(TransportRouteStopRowDto),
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
    TransportRouteStopsControllerAddRouteStop201Response object, {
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
    required TransportRouteStopsControllerAddRouteStop201ResponseBuilder result,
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
                    specifiedType: const FullType(TransportRouteStopRowDto),
                  )
                  as TransportRouteStopRowDto;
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
  TransportRouteStopsControllerAddRouteStop201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TransportRouteStopsControllerAddRouteStop201ResponseBuilder();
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
