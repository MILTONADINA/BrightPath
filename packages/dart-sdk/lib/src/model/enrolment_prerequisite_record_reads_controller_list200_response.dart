//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/enrolment_prerequisite_record_page_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolment_prerequisite_record_reads_controller_list200_response.g.dart';

/// EnrolmentPrerequisiteRecordReadsControllerList200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class EnrolmentPrerequisiteRecordReadsControllerList200Response
    implements
        Built<EnrolmentPrerequisiteRecordReadsControllerList200Response,
            EnrolmentPrerequisiteRecordReadsControllerList200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  EnrolmentPrerequisiteRecordPageView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  EnrolmentPrerequisiteRecordReadsControllerList200Response._();

  factory EnrolmentPrerequisiteRecordReadsControllerList200Response(
          [void updates(
              EnrolmentPrerequisiteRecordReadsControllerList200ResponseBuilder
                  b)]) =
      _$EnrolmentPrerequisiteRecordReadsControllerList200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          EnrolmentPrerequisiteRecordReadsControllerList200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolmentPrerequisiteRecordReadsControllerList200Response>
      get serializer =>
          _$EnrolmentPrerequisiteRecordReadsControllerList200ResponseSerializer();
}

class _$EnrolmentPrerequisiteRecordReadsControllerList200ResponseSerializer
    implements
        PrimitiveSerializer<
            EnrolmentPrerequisiteRecordReadsControllerList200Response> {
  @override
  final Iterable<Type> types = const [
    EnrolmentPrerequisiteRecordReadsControllerList200Response,
    _$EnrolmentPrerequisiteRecordReadsControllerList200Response
  ];

  @override
  final String wireName =
      r'EnrolmentPrerequisiteRecordReadsControllerList200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolmentPrerequisiteRecordReadsControllerList200Response object, {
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
      specifiedType: const FullType(EnrolmentPrerequisiteRecordPageView),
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
    EnrolmentPrerequisiteRecordReadsControllerList200Response object, {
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
    required EnrolmentPrerequisiteRecordReadsControllerList200ResponseBuilder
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
            specifiedType: const FullType(EnrolmentPrerequisiteRecordPageView),
          ) as EnrolmentPrerequisiteRecordPageView;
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
  EnrolmentPrerequisiteRecordReadsControllerList200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        EnrolmentPrerequisiteRecordReadsControllerList200ResponseBuilder();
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
