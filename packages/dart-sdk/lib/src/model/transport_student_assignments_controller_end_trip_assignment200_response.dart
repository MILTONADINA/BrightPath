//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/end_trip_assignment_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_student_assignments_controller_end_trip_assignment200_response.g.dart';

/// TransportStudentAssignmentsControllerEndTripAssignment200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TransportStudentAssignmentsControllerEndTripAssignment200Response
    implements
        Built<
          TransportStudentAssignmentsControllerEndTripAssignment200Response,
          TransportStudentAssignmentsControllerEndTripAssignment200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  EndTripAssignmentResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TransportStudentAssignmentsControllerEndTripAssignment200Response._();

  factory TransportStudentAssignmentsControllerEndTripAssignment200Response([
    void updates(
      TransportStudentAssignmentsControllerEndTripAssignment200ResponseBuilder
      b,
    ),
  ]) = _$TransportStudentAssignmentsControllerEndTripAssignment200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TransportStudentAssignmentsControllerEndTripAssignment200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    TransportStudentAssignmentsControllerEndTripAssignment200Response
  >
  get serializer =>
      _$TransportStudentAssignmentsControllerEndTripAssignment200ResponseSerializer();
}

class _$TransportStudentAssignmentsControllerEndTripAssignment200ResponseSerializer
    implements
        PrimitiveSerializer<
          TransportStudentAssignmentsControllerEndTripAssignment200Response
        > {
  @override
  final Iterable<Type> types = const [
    TransportStudentAssignmentsControllerEndTripAssignment200Response,
    _$TransportStudentAssignmentsControllerEndTripAssignment200Response,
  ];

  @override
  final String wireName =
      r'TransportStudentAssignmentsControllerEndTripAssignment200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportStudentAssignmentsControllerEndTripAssignment200Response object, {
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
      specifiedType: const FullType(EndTripAssignmentResponseDto),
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
    TransportStudentAssignmentsControllerEndTripAssignment200Response object, {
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
    required TransportStudentAssignmentsControllerEndTripAssignment200ResponseBuilder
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
                    specifiedType: const FullType(EndTripAssignmentResponseDto),
                  )
                  as EndTripAssignmentResponseDto;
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
  TransportStudentAssignmentsControllerEndTripAssignment200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TransportStudentAssignmentsControllerEndTripAssignment200ResponseBuilder();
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
