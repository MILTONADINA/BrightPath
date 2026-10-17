//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/assessment_recorded_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_and_leave_controller_assess201_response.g.dart';

/// WorkAndLeaveControllerAssess201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class WorkAndLeaveControllerAssess201Response
    implements
        Built<
          WorkAndLeaveControllerAssess201Response,
          WorkAndLeaveControllerAssess201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AssessmentRecordedResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  WorkAndLeaveControllerAssess201Response._();

  factory WorkAndLeaveControllerAssess201Response([
    void updates(WorkAndLeaveControllerAssess201ResponseBuilder b),
  ]) = _$WorkAndLeaveControllerAssess201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkAndLeaveControllerAssess201ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkAndLeaveControllerAssess201Response> get serializer =>
      _$WorkAndLeaveControllerAssess201ResponseSerializer();
}

class _$WorkAndLeaveControllerAssess201ResponseSerializer
    implements PrimitiveSerializer<WorkAndLeaveControllerAssess201Response> {
  @override
  final Iterable<Type> types = const [
    WorkAndLeaveControllerAssess201Response,
    _$WorkAndLeaveControllerAssess201Response,
  ];

  @override
  final String wireName = r'WorkAndLeaveControllerAssess201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkAndLeaveControllerAssess201Response object, {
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
      specifiedType: const FullType(AssessmentRecordedResponseDto),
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
    WorkAndLeaveControllerAssess201Response object, {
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
    required WorkAndLeaveControllerAssess201ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssessmentRecordedResponseDto),
          ) as AssessmentRecordedResponseDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BrightPathResponseMeta),
          ) as BrightPathResponseMeta;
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
  WorkAndLeaveControllerAssess201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkAndLeaveControllerAssess201ResponseBuilder();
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
