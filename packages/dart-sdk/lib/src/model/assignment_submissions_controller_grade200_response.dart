//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/lms_assignment_journey_legacy_result_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assignment_submissions_controller_grade200_response.g.dart';

/// AssignmentSubmissionsControllerGrade200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AssignmentSubmissionsControllerGrade200Response
    implements
        Built<
          AssignmentSubmissionsControllerGrade200Response,
          AssignmentSubmissionsControllerGrade200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  LmsAssignmentJourneyLegacyResultResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AssignmentSubmissionsControllerGrade200Response._();

  factory AssignmentSubmissionsControllerGrade200Response([
    void updates(AssignmentSubmissionsControllerGrade200ResponseBuilder b),
  ]) = _$AssignmentSubmissionsControllerGrade200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AssignmentSubmissionsControllerGrade200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignmentSubmissionsControllerGrade200Response>
  get serializer =>
      _$AssignmentSubmissionsControllerGrade200ResponseSerializer();
}

class _$AssignmentSubmissionsControllerGrade200ResponseSerializer
    implements
        PrimitiveSerializer<AssignmentSubmissionsControllerGrade200Response> {
  @override
  final Iterable<Type> types = const [
    AssignmentSubmissionsControllerGrade200Response,
    _$AssignmentSubmissionsControllerGrade200Response,
  ];

  @override
  final String wireName = r'AssignmentSubmissionsControllerGrade200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignmentSubmissionsControllerGrade200Response object, {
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
      specifiedType: const FullType(
        LmsAssignmentJourneyLegacyResultResponseDto,
      ),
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
    AssignmentSubmissionsControllerGrade200Response object, {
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
    required AssignmentSubmissionsControllerGrade200ResponseBuilder result,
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
                      LmsAssignmentJourneyLegacyResultResponseDto,
                    ),
                  )
                  as LmsAssignmentJourneyLegacyResultResponseDto;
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
  AssignmentSubmissionsControllerGrade200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignmentSubmissionsControllerGrade200ResponseBuilder();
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
