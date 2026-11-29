//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// OpenAPI Generator 7.20.0 conservatively imports collection/JSON helpers
// for schemas that do not always use them. Generated sources stay strict for
// every behavioral diagnostic while acknowledging those generator-owned
// imports.
// ignore_for_file: unused_element, unused_import
import 'package:brightpath_mobile_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_mobile_api/src/model/attendance_commit_view_dto.dart';

import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attendance_configured_commit_controller_commit201_response.g.dart';

/// AttendanceConfiguredCommitControllerCommit201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AttendanceConfiguredCommitControllerCommit201Response
    implements
        Built<AttendanceConfiguredCommitControllerCommit201Response,
            AttendanceConfiguredCommitControllerCommit201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AttendanceCommitViewDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AttendanceConfiguredCommitControllerCommit201Response._();

  factory AttendanceConfiguredCommitControllerCommit201Response(
      [void updates(
          AttendanceConfiguredCommitControllerCommit201ResponseBuilder
              b)]) = _$AttendanceConfiguredCommitControllerCommit201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          AttendanceConfiguredCommitControllerCommit201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttendanceConfiguredCommitControllerCommit201Response>
      get serializer =>
          _$AttendanceConfiguredCommitControllerCommit201ResponseSerializer();
}

class _$AttendanceConfiguredCommitControllerCommit201ResponseSerializer
    implements
        PrimitiveSerializer<
            AttendanceConfiguredCommitControllerCommit201Response> {
  @override
  final Iterable<Type> types = const [
    AttendanceConfiguredCommitControllerCommit201Response,
    _$AttendanceConfiguredCommitControllerCommit201Response
  ];

  @override
  final String wireName =
      r'AttendanceConfiguredCommitControllerCommit201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttendanceConfiguredCommitControllerCommit201Response object, {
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
      specifiedType: const FullType(AttendanceCommitViewDto),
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
    AttendanceConfiguredCommitControllerCommit201Response object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AttendanceConfiguredCommitControllerCommit201ResponseBuilder
        result,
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
            specifiedType: const FullType(AttendanceCommitViewDto),
          ) as AttendanceCommitViewDto;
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
  AttendanceConfiguredCommitControllerCommit201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AttendanceConfiguredCommitControllerCommit201ResponseBuilder();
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
