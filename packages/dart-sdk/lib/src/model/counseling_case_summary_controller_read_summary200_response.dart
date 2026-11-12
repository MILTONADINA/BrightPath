//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/case_summary_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'counseling_case_summary_controller_read_summary200_response.g.dart';

/// CounselingCaseSummaryControllerReadSummary200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class CounselingCaseSummaryControllerReadSummary200Response
    implements
        Built<
          CounselingCaseSummaryControllerReadSummary200Response,
          CounselingCaseSummaryControllerReadSummary200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  CaseSummaryDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  CounselingCaseSummaryControllerReadSummary200Response._();

  factory CounselingCaseSummaryControllerReadSummary200Response([
    void updates(
      CounselingCaseSummaryControllerReadSummary200ResponseBuilder b,
    ),
  ]) = _$CounselingCaseSummaryControllerReadSummary200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    CounselingCaseSummaryControllerReadSummary200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CounselingCaseSummaryControllerReadSummary200Response>
  get serializer =>
      _$CounselingCaseSummaryControllerReadSummary200ResponseSerializer();
}

class _$CounselingCaseSummaryControllerReadSummary200ResponseSerializer
    implements
        PrimitiveSerializer<
          CounselingCaseSummaryControllerReadSummary200Response
        > {
  @override
  final Iterable<Type> types = const [
    CounselingCaseSummaryControllerReadSummary200Response,
    _$CounselingCaseSummaryControllerReadSummary200Response,
  ];

  @override
  final String wireName =
      r'CounselingCaseSummaryControllerReadSummary200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CounselingCaseSummaryControllerReadSummary200Response object, {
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
      specifiedType: const FullType(CaseSummaryDto),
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
    CounselingCaseSummaryControllerReadSummary200Response object, {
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
    required CounselingCaseSummaryControllerReadSummary200ResponseBuilder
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
            specifiedType: const FullType(CaseSummaryDto),
          ) as CaseSummaryDto;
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
  CounselingCaseSummaryControllerReadSummary200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        CounselingCaseSummaryControllerReadSummary200ResponseBuilder();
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
