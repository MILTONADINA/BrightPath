//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/recruitment_assessment_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_assessments_controller_record_assessment201_response.g.dart';

/// RecruitmentAssessmentsControllerRecordAssessment201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class RecruitmentAssessmentsControllerRecordAssessment201Response
    implements
        Built<
          RecruitmentAssessmentsControllerRecordAssessment201Response,
          RecruitmentAssessmentsControllerRecordAssessment201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  RecruitmentAssessmentViewDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  RecruitmentAssessmentsControllerRecordAssessment201Response._();

  factory RecruitmentAssessmentsControllerRecordAssessment201Response([
    void updates(
      RecruitmentAssessmentsControllerRecordAssessment201ResponseBuilder b,
    ),
  ]) = _$RecruitmentAssessmentsControllerRecordAssessment201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecruitmentAssessmentsControllerRecordAssessment201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentAssessmentsControllerRecordAssessment201Response>
  get serializer =>
      _$RecruitmentAssessmentsControllerRecordAssessment201ResponseSerializer();
}

class _$RecruitmentAssessmentsControllerRecordAssessment201ResponseSerializer
    implements
        PrimitiveSerializer<
          RecruitmentAssessmentsControllerRecordAssessment201Response
        > {
  @override
  final Iterable<Type> types = const [
    RecruitmentAssessmentsControllerRecordAssessment201Response,
    _$RecruitmentAssessmentsControllerRecordAssessment201Response,
  ];

  @override
  final String wireName =
      r'RecruitmentAssessmentsControllerRecordAssessment201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentAssessmentsControllerRecordAssessment201Response object, {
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
      specifiedType: const FullType(RecruitmentAssessmentViewDto),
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
    RecruitmentAssessmentsControllerRecordAssessment201Response object, {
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
    required RecruitmentAssessmentsControllerRecordAssessment201ResponseBuilder
    result,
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
                    specifiedType: const FullType(RecruitmentAssessmentViewDto),
                  )
                  as RecruitmentAssessmentViewDto;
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
  RecruitmentAssessmentsControllerRecordAssessment201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        RecruitmentAssessmentsControllerRecordAssessment201ResponseBuilder();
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
