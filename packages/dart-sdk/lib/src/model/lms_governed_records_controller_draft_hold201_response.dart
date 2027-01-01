//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/lms_governed_record_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_governed_records_controller_draft_hold201_response.g.dart';

/// LmsGovernedRecordsControllerDraftHold201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class LmsGovernedRecordsControllerDraftHold201Response
    implements
        Built<LmsGovernedRecordsControllerDraftHold201Response,
            LmsGovernedRecordsControllerDraftHold201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  LmsGovernedRecordViewDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  LmsGovernedRecordsControllerDraftHold201Response._();

  factory LmsGovernedRecordsControllerDraftHold201Response(
          [void updates(
              LmsGovernedRecordsControllerDraftHold201ResponseBuilder b)]) =
      _$LmsGovernedRecordsControllerDraftHold201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          LmsGovernedRecordsControllerDraftHold201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsGovernedRecordsControllerDraftHold201Response>
      get serializer =>
          _$LmsGovernedRecordsControllerDraftHold201ResponseSerializer();
}

class _$LmsGovernedRecordsControllerDraftHold201ResponseSerializer
    implements
        PrimitiveSerializer<LmsGovernedRecordsControllerDraftHold201Response> {
  @override
  final Iterable<Type> types = const [
    LmsGovernedRecordsControllerDraftHold201Response,
    _$LmsGovernedRecordsControllerDraftHold201Response
  ];

  @override
  final String wireName = r'LmsGovernedRecordsControllerDraftHold201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsGovernedRecordsControllerDraftHold201Response object, {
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
      specifiedType: const FullType(LmsGovernedRecordViewDto),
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
    LmsGovernedRecordsControllerDraftHold201Response object, {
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
    required LmsGovernedRecordsControllerDraftHold201ResponseBuilder result,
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
            specifiedType: const FullType(LmsGovernedRecordViewDto),
          ) as LmsGovernedRecordViewDto;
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
  LmsGovernedRecordsControllerDraftHold201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsGovernedRecordsControllerDraftHold201ResponseBuilder();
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
