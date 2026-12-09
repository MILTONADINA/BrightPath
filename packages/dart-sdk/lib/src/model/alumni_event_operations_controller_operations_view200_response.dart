//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_event_model_operations_view_response_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_operations_controller_operations_view200_response.g.dart';

/// AlumniEventOperationsControllerOperationsView200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AlumniEventOperationsControllerOperationsView200Response
    implements
        Built<
          AlumniEventOperationsControllerOperationsView200Response,
          AlumniEventOperationsControllerOperationsView200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AlumniEventModelOperationsViewResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AlumniEventOperationsControllerOperationsView200Response._();

  factory AlumniEventOperationsControllerOperationsView200Response([
    void updates(
      AlumniEventOperationsControllerOperationsView200ResponseBuilder b,
    ),
  ]) = _$AlumniEventOperationsControllerOperationsView200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniEventOperationsControllerOperationsView200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOperationsControllerOperationsView200Response>
  get serializer =>
      _$AlumniEventOperationsControllerOperationsView200ResponseSerializer();
}

class _$AlumniEventOperationsControllerOperationsView200ResponseSerializer
    implements
        PrimitiveSerializer<
          AlumniEventOperationsControllerOperationsView200Response
        > {
  @override
  final Iterable<Type> types = const [
    AlumniEventOperationsControllerOperationsView200Response,
    _$AlumniEventOperationsControllerOperationsView200Response,
  ];

  @override
  final String wireName =
      r'AlumniEventOperationsControllerOperationsView200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOperationsControllerOperationsView200Response object, {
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
      specifiedType: const FullType(AlumniEventModelOperationsViewResponseDto),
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
    AlumniEventOperationsControllerOperationsView200Response object, {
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
    required AlumniEventOperationsControllerOperationsView200ResponseBuilder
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
                      AlumniEventModelOperationsViewResponseDto,
                    ),
                  )
                  as AlumniEventModelOperationsViewResponseDto;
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
  AlumniEventOperationsControllerOperationsView200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AlumniEventOperationsControllerOperationsView200ResponseBuilder();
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
