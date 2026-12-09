//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/work_leave_leave_request_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_leave_requests_controller_appeal201_response.g.dart';

/// WorkLeaveLeaveRequestsControllerAppeal201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class WorkLeaveLeaveRequestsControllerAppeal201Response
    implements
        Built<
          WorkLeaveLeaveRequestsControllerAppeal201Response,
          WorkLeaveLeaveRequestsControllerAppeal201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  WorkLeaveLeaveRequestViewDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  WorkLeaveLeaveRequestsControllerAppeal201Response._();

  factory WorkLeaveLeaveRequestsControllerAppeal201Response([
    void updates(WorkLeaveLeaveRequestsControllerAppeal201ResponseBuilder b),
  ]) = _$WorkLeaveLeaveRequestsControllerAppeal201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    WorkLeaveLeaveRequestsControllerAppeal201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveLeaveRequestsControllerAppeal201Response>
  get serializer =>
      _$WorkLeaveLeaveRequestsControllerAppeal201ResponseSerializer();
}

class _$WorkLeaveLeaveRequestsControllerAppeal201ResponseSerializer
    implements
        PrimitiveSerializer<WorkLeaveLeaveRequestsControllerAppeal201Response> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveLeaveRequestsControllerAppeal201Response,
    _$WorkLeaveLeaveRequestsControllerAppeal201Response,
  ];

  @override
  final String wireName = r'WorkLeaveLeaveRequestsControllerAppeal201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveLeaveRequestsControllerAppeal201Response object, {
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
      specifiedType: const FullType(WorkLeaveLeaveRequestViewDto),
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
    WorkLeaveLeaveRequestsControllerAppeal201Response object, {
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
    required WorkLeaveLeaveRequestsControllerAppeal201ResponseBuilder result,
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
                    specifiedType: const FullType(WorkLeaveLeaveRequestViewDto),
                  )
                  as WorkLeaveLeaveRequestViewDto;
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
  WorkLeaveLeaveRequestsControllerAppeal201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveLeaveRequestsControllerAppeal201ResponseBuilder();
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
