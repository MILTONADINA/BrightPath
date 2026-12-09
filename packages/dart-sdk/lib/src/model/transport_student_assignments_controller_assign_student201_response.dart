//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/assign_student_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_student_assignments_controller_assign_student201_response.g.dart';

/// TransportStudentAssignmentsControllerAssignStudent201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TransportStudentAssignmentsControllerAssignStudent201Response
    implements
        Built<
          TransportStudentAssignmentsControllerAssignStudent201Response,
          TransportStudentAssignmentsControllerAssignStudent201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AssignStudentResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TransportStudentAssignmentsControllerAssignStudent201Response._();

  factory TransportStudentAssignmentsControllerAssignStudent201Response([
    void updates(
      TransportStudentAssignmentsControllerAssignStudent201ResponseBuilder b,
    ),
  ]) = _$TransportStudentAssignmentsControllerAssignStudent201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TransportStudentAssignmentsControllerAssignStudent201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    TransportStudentAssignmentsControllerAssignStudent201Response
  >
  get serializer =>
      _$TransportStudentAssignmentsControllerAssignStudent201ResponseSerializer();
}

class _$TransportStudentAssignmentsControllerAssignStudent201ResponseSerializer
    implements
        PrimitiveSerializer<
          TransportStudentAssignmentsControllerAssignStudent201Response
        > {
  @override
  final Iterable<Type> types = const [
    TransportStudentAssignmentsControllerAssignStudent201Response,
    _$TransportStudentAssignmentsControllerAssignStudent201Response,
  ];

  @override
  final String wireName =
      r'TransportStudentAssignmentsControllerAssignStudent201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportStudentAssignmentsControllerAssignStudent201Response object, {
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
      specifiedType: const FullType(AssignStudentResponseDto),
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
    TransportStudentAssignmentsControllerAssignStudent201Response object, {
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
    required TransportStudentAssignmentsControllerAssignStudent201ResponseBuilder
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
                    specifiedType: const FullType(AssignStudentResponseDto),
                  )
                  as AssignStudentResponseDto;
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
  TransportStudentAssignmentsControllerAssignStudent201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TransportStudentAssignmentsControllerAssignStudent201ResponseBuilder();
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
