//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_outcomes_correction_receipt_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_regulator_submissions_controller_correct201_response.g.dart';

/// AlumniRegulatorSubmissionsControllerCorrect201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AlumniRegulatorSubmissionsControllerCorrect201Response
    implements
        Built<
          AlumniRegulatorSubmissionsControllerCorrect201Response,
          AlumniRegulatorSubmissionsControllerCorrect201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AlumniOutcomesCorrectionReceiptDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AlumniRegulatorSubmissionsControllerCorrect201Response._();

  factory AlumniRegulatorSubmissionsControllerCorrect201Response([
    void updates(
      AlumniRegulatorSubmissionsControllerCorrect201ResponseBuilder b,
    ),
  ]) = _$AlumniRegulatorSubmissionsControllerCorrect201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniRegulatorSubmissionsControllerCorrect201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniRegulatorSubmissionsControllerCorrect201Response>
  get serializer =>
      _$AlumniRegulatorSubmissionsControllerCorrect201ResponseSerializer();
}

class _$AlumniRegulatorSubmissionsControllerCorrect201ResponseSerializer
    implements
        PrimitiveSerializer<
          AlumniRegulatorSubmissionsControllerCorrect201Response
        > {
  @override
  final Iterable<Type> types = const [
    AlumniRegulatorSubmissionsControllerCorrect201Response,
    _$AlumniRegulatorSubmissionsControllerCorrect201Response,
  ];

  @override
  final String wireName =
      r'AlumniRegulatorSubmissionsControllerCorrect201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniRegulatorSubmissionsControllerCorrect201Response object, {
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
      specifiedType: const FullType(AlumniOutcomesCorrectionReceiptDto),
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
    AlumniRegulatorSubmissionsControllerCorrect201Response object, {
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
    required AlumniRegulatorSubmissionsControllerCorrect201ResponseBuilder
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
                      AlumniOutcomesCorrectionReceiptDto,
                    ),
                  )
                  as AlumniOutcomesCorrectionReceiptDto;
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
  AlumniRegulatorSubmissionsControllerCorrect201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AlumniRegulatorSubmissionsControllerCorrect201ResponseBuilder();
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
