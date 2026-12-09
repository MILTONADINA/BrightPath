//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/tvet_logbook_corrected_entry_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_logbook_evidence_controller_correct_entry201_response.g.dart';

/// TvetLogbookEvidenceControllerCorrectEntry201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TvetLogbookEvidenceControllerCorrectEntry201Response
    implements
        Built<
          TvetLogbookEvidenceControllerCorrectEntry201Response,
          TvetLogbookEvidenceControllerCorrectEntry201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TvetLogbookCorrectedEntryResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TvetLogbookEvidenceControllerCorrectEntry201Response._();

  factory TvetLogbookEvidenceControllerCorrectEntry201Response([
    void updates(TvetLogbookEvidenceControllerCorrectEntry201ResponseBuilder b),
  ]) = _$TvetLogbookEvidenceControllerCorrectEntry201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TvetLogbookEvidenceControllerCorrectEntry201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetLogbookEvidenceControllerCorrectEntry201Response>
  get serializer =>
      _$TvetLogbookEvidenceControllerCorrectEntry201ResponseSerializer();
}

class _$TvetLogbookEvidenceControllerCorrectEntry201ResponseSerializer
    implements
        PrimitiveSerializer<
          TvetLogbookEvidenceControllerCorrectEntry201Response
        > {
  @override
  final Iterable<Type> types = const [
    TvetLogbookEvidenceControllerCorrectEntry201Response,
    _$TvetLogbookEvidenceControllerCorrectEntry201Response,
  ];

  @override
  final String wireName =
      r'TvetLogbookEvidenceControllerCorrectEntry201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetLogbookEvidenceControllerCorrectEntry201Response object, {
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
      specifiedType: const FullType(TvetLogbookCorrectedEntryResponseDto),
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
    TvetLogbookEvidenceControllerCorrectEntry201Response object, {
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
    required TvetLogbookEvidenceControllerCorrectEntry201ResponseBuilder result,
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
                      TvetLogbookCorrectedEntryResponseDto,
                    ),
                  )
                  as TvetLogbookCorrectedEntryResponseDto;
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
  TvetLogbookEvidenceControllerCorrectEntry201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TvetLogbookEvidenceControllerCorrectEntry201ResponseBuilder();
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
