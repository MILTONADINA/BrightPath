//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/student_certificate_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'students_profile_controller_get_certificates200_response.g.dart';

/// StudentsProfileControllerGetCertificates200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class StudentsProfileControllerGetCertificates200Response
    implements
        Built<
          StudentsProfileControllerGetCertificates200Response,
          StudentsProfileControllerGetCertificates200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<StudentCertificateResponseDto> get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  StudentsProfileControllerGetCertificates200Response._();

  factory StudentsProfileControllerGetCertificates200Response([
    void updates(StudentsProfileControllerGetCertificates200ResponseBuilder b),
  ]) = _$StudentsProfileControllerGetCertificates200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    StudentsProfileControllerGetCertificates200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentsProfileControllerGetCertificates200Response>
  get serializer =>
      _$StudentsProfileControllerGetCertificates200ResponseSerializer();
}

class _$StudentsProfileControllerGetCertificates200ResponseSerializer
    implements
        PrimitiveSerializer<
          StudentsProfileControllerGetCertificates200Response
        > {
  @override
  final Iterable<Type> types = const [
    StudentsProfileControllerGetCertificates200Response,
    _$StudentsProfileControllerGetCertificates200Response,
  ];

  @override
  final String wireName =
      r'StudentsProfileControllerGetCertificates200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentsProfileControllerGetCertificates200Response object, {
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
      specifiedType: const FullType(BuiltList, [
        FullType(StudentCertificateResponseDto),
      ]),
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
    StudentsProfileControllerGetCertificates200Response object, {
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
    required StudentsProfileControllerGetCertificates200ResponseBuilder result,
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
            specifiedType: const FullType(BuiltList, [
              FullType(StudentCertificateResponseDto),
            ]),
          ) as BuiltList<StudentCertificateResponseDto>;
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
  StudentsProfileControllerGetCertificates200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentsProfileControllerGetCertificates200ResponseBuilder();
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
