//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/transport_assignment_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_student_assignments_controller_remove_student_assignment200_response.g.dart';

/// TransportStudentAssignmentsControllerRemoveStudentAssignment200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TransportStudentAssignmentsControllerRemoveStudentAssignment200Response
    implements
        Built<
          TransportStudentAssignmentsControllerRemoveStudentAssignment200Response,
          TransportStudentAssignmentsControllerRemoveStudentAssignment200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TransportAssignmentRowDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TransportStudentAssignmentsControllerRemoveStudentAssignment200Response._();

  factory TransportStudentAssignmentsControllerRemoveStudentAssignment200Response([
    void updates(
      TransportStudentAssignmentsControllerRemoveStudentAssignment200ResponseBuilder
      b,
    ),
  ]) =
      _$TransportStudentAssignmentsControllerRemoveStudentAssignment200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TransportStudentAssignmentsControllerRemoveStudentAssignment200ResponseBuilder
    b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    TransportStudentAssignmentsControllerRemoveStudentAssignment200Response
  >
  get serializer =>
      _$TransportStudentAssignmentsControllerRemoveStudentAssignment200ResponseSerializer();
}

class _$TransportStudentAssignmentsControllerRemoveStudentAssignment200ResponseSerializer
    implements
        PrimitiveSerializer<
          TransportStudentAssignmentsControllerRemoveStudentAssignment200Response
        > {
  @override
  final Iterable<Type> types = const [
    TransportStudentAssignmentsControllerRemoveStudentAssignment200Response,
    _$TransportStudentAssignmentsControllerRemoveStudentAssignment200Response,
  ];

  @override
  final String wireName =
      r'TransportStudentAssignmentsControllerRemoveStudentAssignment200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportStudentAssignmentsControllerRemoveStudentAssignment200Response
    object, {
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
      specifiedType: const FullType(TransportAssignmentRowDto),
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
    TransportStudentAssignmentsControllerRemoveStudentAssignment200Response
    object, {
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
    required TransportStudentAssignmentsControllerRemoveStudentAssignment200ResponseBuilder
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
                    specifiedType: const FullType(TransportAssignmentRowDto),
                  )
                  as TransportAssignmentRowDto;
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
  TransportStudentAssignmentsControllerRemoveStudentAssignment200Response
  deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TransportStudentAssignmentsControllerRemoveStudentAssignment200ResponseBuilder();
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
