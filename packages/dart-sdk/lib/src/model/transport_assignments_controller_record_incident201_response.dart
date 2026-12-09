//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/record_incident_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_assignments_controller_record_incident201_response.g.dart';

/// TransportAssignmentsControllerRecordIncident201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TransportAssignmentsControllerRecordIncident201Response
    implements
        Built<
          TransportAssignmentsControllerRecordIncident201Response,
          TransportAssignmentsControllerRecordIncident201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  RecordIncidentResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TransportAssignmentsControllerRecordIncident201Response._();

  factory TransportAssignmentsControllerRecordIncident201Response([
    void updates(
      TransportAssignmentsControllerRecordIncident201ResponseBuilder b,
    ),
  ]) = _$TransportAssignmentsControllerRecordIncident201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TransportAssignmentsControllerRecordIncident201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportAssignmentsControllerRecordIncident201Response>
  get serializer =>
      _$TransportAssignmentsControllerRecordIncident201ResponseSerializer();
}

class _$TransportAssignmentsControllerRecordIncident201ResponseSerializer
    implements
        PrimitiveSerializer<
          TransportAssignmentsControllerRecordIncident201Response
        > {
  @override
  final Iterable<Type> types = const [
    TransportAssignmentsControllerRecordIncident201Response,
    _$TransportAssignmentsControllerRecordIncident201Response,
  ];

  @override
  final String wireName =
      r'TransportAssignmentsControllerRecordIncident201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportAssignmentsControllerRecordIncident201Response object, {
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
      specifiedType: const FullType(RecordIncidentResponseDto),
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
    TransportAssignmentsControllerRecordIncident201Response object, {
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
    required TransportAssignmentsControllerRecordIncident201ResponseBuilder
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
                    specifiedType: const FullType(RecordIncidentResponseDto),
                  )
                  as RecordIncidentResponseDto;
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
  TransportAssignmentsControllerRecordIncident201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TransportAssignmentsControllerRecordIncident201ResponseBuilder();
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
