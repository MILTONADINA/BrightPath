//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_quiz_own_attempt_record_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_attempts_controller_allocate201_response.g.dart';

/// LmsQuizAttemptsControllerAllocate201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class LmsQuizAttemptsControllerAllocate201Response
    implements
        Built<
          LmsQuizAttemptsControllerAllocate201Response,
          LmsQuizAttemptsControllerAllocate201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  LmsQuizOwnAttemptRecordDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  LmsQuizAttemptsControllerAllocate201Response._();

  factory LmsQuizAttemptsControllerAllocate201Response([
    void updates(LmsQuizAttemptsControllerAllocate201ResponseBuilder b),
  ]) = _$LmsQuizAttemptsControllerAllocate201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    LmsQuizAttemptsControllerAllocate201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizAttemptsControllerAllocate201Response>
  get serializer => _$LmsQuizAttemptsControllerAllocate201ResponseSerializer();
}

class _$LmsQuizAttemptsControllerAllocate201ResponseSerializer
    implements
        PrimitiveSerializer<LmsQuizAttemptsControllerAllocate201Response> {
  @override
  final Iterable<Type> types = const [
    LmsQuizAttemptsControllerAllocate201Response,
    _$LmsQuizAttemptsControllerAllocate201Response,
  ];

  @override
  final String wireName = r'LmsQuizAttemptsControllerAllocate201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizAttemptsControllerAllocate201Response object, {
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
      specifiedType: const FullType(LmsQuizOwnAttemptRecordDto),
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
    LmsQuizAttemptsControllerAllocate201Response object, {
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
    required LmsQuizAttemptsControllerAllocate201ResponseBuilder result,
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
                    specifiedType: const FullType(LmsQuizOwnAttemptRecordDto),
                  )
                  as LmsQuizOwnAttemptRecordDto;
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
  LmsQuizAttemptsControllerAllocate201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizAttemptsControllerAllocate201ResponseBuilder();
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
