//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/grading_scale_version_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grading_scale_version_controller_activate_version201_response.g.dart';

/// GradingScaleVersionControllerActivateVersion201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class GradingScaleVersionControllerActivateVersion201Response
    implements
        Built<
          GradingScaleVersionControllerActivateVersion201Response,
          GradingScaleVersionControllerActivateVersion201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  GradingScaleVersionResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  GradingScaleVersionControllerActivateVersion201Response._();

  factory GradingScaleVersionControllerActivateVersion201Response([
    void updates(
      GradingScaleVersionControllerActivateVersion201ResponseBuilder b,
    ),
  ]) = _$GradingScaleVersionControllerActivateVersion201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    GradingScaleVersionControllerActivateVersion201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradingScaleVersionControllerActivateVersion201Response>
  get serializer =>
      _$GradingScaleVersionControllerActivateVersion201ResponseSerializer();
}

class _$GradingScaleVersionControllerActivateVersion201ResponseSerializer
    implements
        PrimitiveSerializer<
          GradingScaleVersionControllerActivateVersion201Response
        > {
  @override
  final Iterable<Type> types = const [
    GradingScaleVersionControllerActivateVersion201Response,
    _$GradingScaleVersionControllerActivateVersion201Response,
  ];

  @override
  final String wireName =
      r'GradingScaleVersionControllerActivateVersion201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradingScaleVersionControllerActivateVersion201Response object, {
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
      specifiedType: const FullType(GradingScaleVersionResponseDto),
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
    GradingScaleVersionControllerActivateVersion201Response object, {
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
    required GradingScaleVersionControllerActivateVersion201ResponseBuilder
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
                      GradingScaleVersionResponseDto,
                    ),
                  )
                  as GradingScaleVersionResponseDto;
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
  GradingScaleVersionControllerActivateVersion201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        GradingScaleVersionControllerActivateVersion201ResponseBuilder();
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
