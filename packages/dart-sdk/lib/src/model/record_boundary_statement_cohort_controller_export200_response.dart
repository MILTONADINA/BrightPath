//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/record_boundary_statement_export_response_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_statement_cohort_controller_export200_response.g.dart';

/// RecordBoundaryStatementCohortControllerExport200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class RecordBoundaryStatementCohortControllerExport200Response
    implements
        Built<
          RecordBoundaryStatementCohortControllerExport200Response,
          RecordBoundaryStatementCohortControllerExport200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  RecordBoundaryStatementExportResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  RecordBoundaryStatementCohortControllerExport200Response._();

  factory RecordBoundaryStatementCohortControllerExport200Response([
    void updates(
      RecordBoundaryStatementCohortControllerExport200ResponseBuilder b,
    ),
  ]) = _$RecordBoundaryStatementCohortControllerExport200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecordBoundaryStatementCohortControllerExport200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryStatementCohortControllerExport200Response>
  get serializer =>
      _$RecordBoundaryStatementCohortControllerExport200ResponseSerializer();
}

class _$RecordBoundaryStatementCohortControllerExport200ResponseSerializer
    implements
        PrimitiveSerializer<
          RecordBoundaryStatementCohortControllerExport200Response
        > {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryStatementCohortControllerExport200Response,
    _$RecordBoundaryStatementCohortControllerExport200Response,
  ];

  @override
  final String wireName =
      r'RecordBoundaryStatementCohortControllerExport200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryStatementCohortControllerExport200Response object, {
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
      specifiedType: const FullType(RecordBoundaryStatementExportResponseDto),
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
    RecordBoundaryStatementCohortControllerExport200Response object, {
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
    required RecordBoundaryStatementCohortControllerExport200ResponseBuilder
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
                    specifiedType: const FullType(
                      RecordBoundaryStatementExportResponseDto,
                    ),
                  )
                  as RecordBoundaryStatementExportResponseDto;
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
  RecordBoundaryStatementCohortControllerExport200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        RecordBoundaryStatementCohortControllerExport200ResponseBuilder();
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
