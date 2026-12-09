//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/alumni_outcomes_wire_attempt_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_international_controller_initiate_wire201_response.g.dart';

/// AlumniInternationalControllerInitiateWire201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AlumniInternationalControllerInitiateWire201Response
    implements
        Built<
          AlumniInternationalControllerInitiateWire201Response,
          AlumniInternationalControllerInitiateWire201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AlumniOutcomesWireAttemptDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AlumniInternationalControllerInitiateWire201Response._();

  factory AlumniInternationalControllerInitiateWire201Response([
    void updates(AlumniInternationalControllerInitiateWire201ResponseBuilder b),
  ]) = _$AlumniInternationalControllerInitiateWire201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniInternationalControllerInitiateWire201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniInternationalControllerInitiateWire201Response>
  get serializer =>
      _$AlumniInternationalControllerInitiateWire201ResponseSerializer();
}

class _$AlumniInternationalControllerInitiateWire201ResponseSerializer
    implements
        PrimitiveSerializer<
          AlumniInternationalControllerInitiateWire201Response
        > {
  @override
  final Iterable<Type> types = const [
    AlumniInternationalControllerInitiateWire201Response,
    _$AlumniInternationalControllerInitiateWire201Response,
  ];

  @override
  final String wireName =
      r'AlumniInternationalControllerInitiateWire201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniInternationalControllerInitiateWire201Response object, {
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
      specifiedType: const FullType(AlumniOutcomesWireAttemptDto),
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
    AlumniInternationalControllerInitiateWire201Response object, {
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
    required AlumniInternationalControllerInitiateWire201ResponseBuilder result,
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
                    specifiedType: const FullType(AlumniOutcomesWireAttemptDto),
                  )
                  as AlumniOutcomesWireAttemptDto;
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
  AlumniInternationalControllerInitiateWire201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AlumniInternationalControllerInitiateWire201ResponseBuilder();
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
