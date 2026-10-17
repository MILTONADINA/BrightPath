//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/notice_ack_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_and_leave_controller_notice201_response.g.dart';

/// WorkAndLeaveControllerNotice201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class WorkAndLeaveControllerNotice201Response
    implements
        Built<
          WorkAndLeaveControllerNotice201Response,
          WorkAndLeaveControllerNotice201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  NoticeAckResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  WorkAndLeaveControllerNotice201Response._();

  factory WorkAndLeaveControllerNotice201Response([
    void updates(WorkAndLeaveControllerNotice201ResponseBuilder b),
  ]) = _$WorkAndLeaveControllerNotice201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkAndLeaveControllerNotice201ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkAndLeaveControllerNotice201Response> get serializer =>
      _$WorkAndLeaveControllerNotice201ResponseSerializer();
}

class _$WorkAndLeaveControllerNotice201ResponseSerializer
    implements PrimitiveSerializer<WorkAndLeaveControllerNotice201Response> {
  @override
  final Iterable<Type> types = const [
    WorkAndLeaveControllerNotice201Response,
    _$WorkAndLeaveControllerNotice201Response,
  ];

  @override
  final String wireName = r'WorkAndLeaveControllerNotice201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkAndLeaveControllerNotice201Response object, {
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
      specifiedType: const FullType(NoticeAckResponseDto),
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
    WorkAndLeaveControllerNotice201Response object, {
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
    required WorkAndLeaveControllerNotice201ResponseBuilder result,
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
            specifiedType: const FullType(NoticeAckResponseDto),
          ) as NoticeAckResponseDto;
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
  WorkAndLeaveControllerNotice201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkAndLeaveControllerNotice201ResponseBuilder();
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
