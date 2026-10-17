//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/versioned_record_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_and_leave_controller_criteria201_response.g.dart';

/// WorkAndLeaveControllerCriteria201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class WorkAndLeaveControllerCriteria201Response
    implements
        Built<
          WorkAndLeaveControllerCriteria201Response,
          WorkAndLeaveControllerCriteria201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  VersionedRecordResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  WorkAndLeaveControllerCriteria201Response._();

  factory WorkAndLeaveControllerCriteria201Response([
    void updates(WorkAndLeaveControllerCriteria201ResponseBuilder b),
  ]) = _$WorkAndLeaveControllerCriteria201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkAndLeaveControllerCriteria201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkAndLeaveControllerCriteria201Response> get serializer =>
      _$WorkAndLeaveControllerCriteria201ResponseSerializer();
}

class _$WorkAndLeaveControllerCriteria201ResponseSerializer
    implements PrimitiveSerializer<WorkAndLeaveControllerCriteria201Response> {
  @override
  final Iterable<Type> types = const [
    WorkAndLeaveControllerCriteria201Response,
    _$WorkAndLeaveControllerCriteria201Response,
  ];

  @override
  final String wireName = r'WorkAndLeaveControllerCriteria201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkAndLeaveControllerCriteria201Response object, {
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
      specifiedType: const FullType(VersionedRecordResponseDto),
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
    WorkAndLeaveControllerCriteria201Response object, {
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
    required WorkAndLeaveControllerCriteria201ResponseBuilder result,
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
            specifiedType: const FullType(VersionedRecordResponseDto),
          ) as VersionedRecordResponseDto;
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
  WorkAndLeaveControllerCriteria201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkAndLeaveControllerCriteria201ResponseBuilder();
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
