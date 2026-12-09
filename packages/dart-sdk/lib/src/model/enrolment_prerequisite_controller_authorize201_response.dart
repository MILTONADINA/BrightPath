//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/enrolment_prerequisite_record_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolment_prerequisite_controller_authorize201_response.g.dart';

/// EnrolmentPrerequisiteControllerAuthorize201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class EnrolmentPrerequisiteControllerAuthorize201Response
    implements
        Built<
          EnrolmentPrerequisiteControllerAuthorize201Response,
          EnrolmentPrerequisiteControllerAuthorize201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  EnrolmentPrerequisiteRecordView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  EnrolmentPrerequisiteControllerAuthorize201Response._();

  factory EnrolmentPrerequisiteControllerAuthorize201Response([
    void updates(EnrolmentPrerequisiteControllerAuthorize201ResponseBuilder b),
  ]) = _$EnrolmentPrerequisiteControllerAuthorize201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    EnrolmentPrerequisiteControllerAuthorize201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolmentPrerequisiteControllerAuthorize201Response>
  get serializer =>
      _$EnrolmentPrerequisiteControllerAuthorize201ResponseSerializer();
}

class _$EnrolmentPrerequisiteControllerAuthorize201ResponseSerializer
    implements
        PrimitiveSerializer<
          EnrolmentPrerequisiteControllerAuthorize201Response
        > {
  @override
  final Iterable<Type> types = const [
    EnrolmentPrerequisiteControllerAuthorize201Response,
    _$EnrolmentPrerequisiteControllerAuthorize201Response,
  ];

  @override
  final String wireName =
      r'EnrolmentPrerequisiteControllerAuthorize201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolmentPrerequisiteControllerAuthorize201Response object, {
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
      specifiedType: const FullType(EnrolmentPrerequisiteRecordView),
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
    EnrolmentPrerequisiteControllerAuthorize201Response object, {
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
    required EnrolmentPrerequisiteControllerAuthorize201ResponseBuilder result,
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
                    specifiedType: const FullType(
                      EnrolmentPrerequisiteRecordView,
                    ),
                  )
                  as EnrolmentPrerequisiteRecordView;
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
  EnrolmentPrerequisiteControllerAuthorize201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolmentPrerequisiteControllerAuthorize201ResponseBuilder();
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
