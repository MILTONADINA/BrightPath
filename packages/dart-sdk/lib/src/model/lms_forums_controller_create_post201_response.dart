//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/lms_discussion_legacy_post_receipt_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forums_controller_create_post201_response.g.dart';

/// LmsForumsControllerCreatePost201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class LmsForumsControllerCreatePost201Response
    implements
        Built<
          LmsForumsControllerCreatePost201Response,
          LmsForumsControllerCreatePost201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  LmsDiscussionLegacyPostReceiptDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  LmsForumsControllerCreatePost201Response._();

  factory LmsForumsControllerCreatePost201Response([
    void updates(LmsForumsControllerCreatePost201ResponseBuilder b),
  ]) = _$LmsForumsControllerCreatePost201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumsControllerCreatePost201ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumsControllerCreatePost201Response> get serializer =>
      _$LmsForumsControllerCreatePost201ResponseSerializer();
}

class _$LmsForumsControllerCreatePost201ResponseSerializer
    implements PrimitiveSerializer<LmsForumsControllerCreatePost201Response> {
  @override
  final Iterable<Type> types = const [
    LmsForumsControllerCreatePost201Response,
    _$LmsForumsControllerCreatePost201Response,
  ];

  @override
  final String wireName = r'LmsForumsControllerCreatePost201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumsControllerCreatePost201Response object, {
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
      specifiedType: const FullType(LmsDiscussionLegacyPostReceiptDto),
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
    LmsForumsControllerCreatePost201Response object, {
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
    required LmsForumsControllerCreatePost201ResponseBuilder result,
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
                      LmsDiscussionLegacyPostReceiptDto,
                    ),
                  )
                  as LmsDiscussionLegacyPostReceiptDto;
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
  LmsForumsControllerCreatePost201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumsControllerCreatePost201ResponseBuilder();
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
