//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/comm_moderation_restriction_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_decisions_controller_restrict201_response.g.dart';

/// CommModerationDecisionsControllerRestrict201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class CommModerationDecisionsControllerRestrict201Response
    implements
        Built<
          CommModerationDecisionsControllerRestrict201Response,
          CommModerationDecisionsControllerRestrict201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  CommModerationRestrictionResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  CommModerationDecisionsControllerRestrict201Response._();

  factory CommModerationDecisionsControllerRestrict201Response([
    void updates(CommModerationDecisionsControllerRestrict201ResponseBuilder b),
  ]) = _$CommModerationDecisionsControllerRestrict201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    CommModerationDecisionsControllerRestrict201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationDecisionsControllerRestrict201Response>
  get serializer =>
      _$CommModerationDecisionsControllerRestrict201ResponseSerializer();
}

class _$CommModerationDecisionsControllerRestrict201ResponseSerializer
    implements
        PrimitiveSerializer<
          CommModerationDecisionsControllerRestrict201Response
        > {
  @override
  final Iterable<Type> types = const [
    CommModerationDecisionsControllerRestrict201Response,
    _$CommModerationDecisionsControllerRestrict201Response,
  ];

  @override
  final String wireName =
      r'CommModerationDecisionsControllerRestrict201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationDecisionsControllerRestrict201Response object, {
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
      specifiedType: const FullType(CommModerationRestrictionResponseDto),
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
    CommModerationDecisionsControllerRestrict201Response object, {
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
    required CommModerationDecisionsControllerRestrict201ResponseBuilder result,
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
                      CommModerationRestrictionResponseDto,
                    ),
                  )
                  as CommModerationRestrictionResponseDto;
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
  CommModerationDecisionsControllerRestrict201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        CommModerationDecisionsControllerRestrict201ResponseBuilder();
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
