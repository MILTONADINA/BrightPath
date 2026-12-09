//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/grading_scale_band_lookup_response_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grading_scale_version_controller_band_for200_response.g.dart';

/// GradingScaleVersionControllerBandFor200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class GradingScaleVersionControllerBandFor200Response
    implements
        Built<
          GradingScaleVersionControllerBandFor200Response,
          GradingScaleVersionControllerBandFor200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  GradingScaleBandLookupResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  GradingScaleVersionControllerBandFor200Response._();

  factory GradingScaleVersionControllerBandFor200Response([
    void updates(GradingScaleVersionControllerBandFor200ResponseBuilder b),
  ]) = _$GradingScaleVersionControllerBandFor200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    GradingScaleVersionControllerBandFor200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradingScaleVersionControllerBandFor200Response>
  get serializer =>
      _$GradingScaleVersionControllerBandFor200ResponseSerializer();
}

class _$GradingScaleVersionControllerBandFor200ResponseSerializer
    implements
        PrimitiveSerializer<GradingScaleVersionControllerBandFor200Response> {
  @override
  final Iterable<Type> types = const [
    GradingScaleVersionControllerBandFor200Response,
    _$GradingScaleVersionControllerBandFor200Response,
  ];

  @override
  final String wireName = r'GradingScaleVersionControllerBandFor200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradingScaleVersionControllerBandFor200Response object, {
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
      specifiedType: const FullType(GradingScaleBandLookupResponseDto),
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
    GradingScaleVersionControllerBandFor200Response object, {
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
    required GradingScaleVersionControllerBandFor200ResponseBuilder result,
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
                      GradingScaleBandLookupResponseDto,
                    ),
                  )
                  as GradingScaleBandLookupResponseDto;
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
  GradingScaleVersionControllerBandFor200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradingScaleVersionControllerBandFor200ResponseBuilder();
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
