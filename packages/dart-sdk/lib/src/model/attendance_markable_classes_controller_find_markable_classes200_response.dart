//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/markable_attendance_classes_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attendance_markable_classes_controller_find_markable_classes200_response.g.dart';

/// AttendanceMarkableClassesControllerFindMarkableClasses200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AttendanceMarkableClassesControllerFindMarkableClasses200Response
    implements
        Built<AttendanceMarkableClassesControllerFindMarkableClasses200Response,
            AttendanceMarkableClassesControllerFindMarkableClasses200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  MarkableAttendanceClassesResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AttendanceMarkableClassesControllerFindMarkableClasses200Response._();

  factory AttendanceMarkableClassesControllerFindMarkableClasses200Response(
          [void updates(
              AttendanceMarkableClassesControllerFindMarkableClasses200ResponseBuilder
                  b)]) =
      _$AttendanceMarkableClassesControllerFindMarkableClasses200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          AttendanceMarkableClassesControllerFindMarkableClasses200ResponseBuilder
              b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
          AttendanceMarkableClassesControllerFindMarkableClasses200Response>
      get serializer =>
          _$AttendanceMarkableClassesControllerFindMarkableClasses200ResponseSerializer();
}

class _$AttendanceMarkableClassesControllerFindMarkableClasses200ResponseSerializer
    implements
        PrimitiveSerializer<
            AttendanceMarkableClassesControllerFindMarkableClasses200Response> {
  @override
  final Iterable<Type> types = const [
    AttendanceMarkableClassesControllerFindMarkableClasses200Response,
    _$AttendanceMarkableClassesControllerFindMarkableClasses200Response
  ];

  @override
  final String wireName =
      r'AttendanceMarkableClassesControllerFindMarkableClasses200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttendanceMarkableClassesControllerFindMarkableClasses200Response object, {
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
      specifiedType: const FullType(MarkableAttendanceClassesResponseDto),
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
    AttendanceMarkableClassesControllerFindMarkableClasses200Response object, {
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
    required AttendanceMarkableClassesControllerFindMarkableClasses200ResponseBuilder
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
            specifiedType: const FullType(MarkableAttendanceClassesResponseDto),
          ) as MarkableAttendanceClassesResponseDto;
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
  AttendanceMarkableClassesControllerFindMarkableClasses200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AttendanceMarkableClassesControllerFindMarkableClasses200ResponseBuilder();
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
