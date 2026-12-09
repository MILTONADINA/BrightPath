//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/alumni_event_ops_check_in_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_check_in_controller_correct200_response.g.dart';

/// AlumniEventCheckInControllerCorrect200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AlumniEventCheckInControllerCorrect200Response
    implements
        Built<
          AlumniEventCheckInControllerCorrect200Response,
          AlumniEventCheckInControllerCorrect200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AlumniEventOpsCheckInResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AlumniEventCheckInControllerCorrect200Response._();

  factory AlumniEventCheckInControllerCorrect200Response([
    void updates(AlumniEventCheckInControllerCorrect200ResponseBuilder b),
  ]) = _$AlumniEventCheckInControllerCorrect200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniEventCheckInControllerCorrect200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventCheckInControllerCorrect200Response>
  get serializer =>
      _$AlumniEventCheckInControllerCorrect200ResponseSerializer();
}

class _$AlumniEventCheckInControllerCorrect200ResponseSerializer
    implements
        PrimitiveSerializer<AlumniEventCheckInControllerCorrect200Response> {
  @override
  final Iterable<Type> types = const [
    AlumniEventCheckInControllerCorrect200Response,
    _$AlumniEventCheckInControllerCorrect200Response,
  ];

  @override
  final String wireName = r'AlumniEventCheckInControllerCorrect200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventCheckInControllerCorrect200Response object, {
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
      specifiedType: const FullType(AlumniEventOpsCheckInResponseDto),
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
    AlumniEventCheckInControllerCorrect200Response object, {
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
    required AlumniEventCheckInControllerCorrect200ResponseBuilder result,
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
                      AlumniEventOpsCheckInResponseDto,
                    ),
                  )
                  as AlumniEventOpsCheckInResponseDto;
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
  AlumniEventCheckInControllerCorrect200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventCheckInControllerCorrect200ResponseBuilder();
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
