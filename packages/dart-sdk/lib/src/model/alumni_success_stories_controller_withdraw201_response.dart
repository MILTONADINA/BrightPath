//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/alumni_story_withdrawal_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_success_stories_controller_withdraw201_response.g.dart';

/// AlumniSuccessStoriesControllerWithdraw201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AlumniSuccessStoriesControllerWithdraw201Response
    implements
        Built<
          AlumniSuccessStoriesControllerWithdraw201Response,
          AlumniSuccessStoriesControllerWithdraw201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AlumniStoryWithdrawalResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AlumniSuccessStoriesControllerWithdraw201Response._();

  factory AlumniSuccessStoriesControllerWithdraw201Response([
    void updates(AlumniSuccessStoriesControllerWithdraw201ResponseBuilder b),
  ]) = _$AlumniSuccessStoriesControllerWithdraw201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniSuccessStoriesControllerWithdraw201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniSuccessStoriesControllerWithdraw201Response>
  get serializer =>
      _$AlumniSuccessStoriesControllerWithdraw201ResponseSerializer();
}

class _$AlumniSuccessStoriesControllerWithdraw201ResponseSerializer
    implements
        PrimitiveSerializer<AlumniSuccessStoriesControllerWithdraw201Response> {
  @override
  final Iterable<Type> types = const [
    AlumniSuccessStoriesControllerWithdraw201Response,
    _$AlumniSuccessStoriesControllerWithdraw201Response,
  ];

  @override
  final String wireName = r'AlumniSuccessStoriesControllerWithdraw201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniSuccessStoriesControllerWithdraw201Response object, {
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
      specifiedType: const FullType(AlumniStoryWithdrawalResponseDto),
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
    AlumniSuccessStoriesControllerWithdraw201Response object, {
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
    required AlumniSuccessStoriesControllerWithdraw201ResponseBuilder result,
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
                      AlumniStoryWithdrawalResponseDto,
                    ),
                  )
                  as AlumniStoryWithdrawalResponseDto;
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
  AlumniSuccessStoriesControllerWithdraw201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniSuccessStoriesControllerWithdraw201ResponseBuilder();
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
