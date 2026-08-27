//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/platform_converted_revenue_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_controller_get_platform_revenue200_response.g.dart';

/// PlatformControllerGetPlatformRevenue200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class PlatformControllerGetPlatformRevenue200Response
    implements
        Built<
          PlatformControllerGetPlatformRevenue200Response,
          PlatformControllerGetPlatformRevenue200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  PlatformConvertedRevenueResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  PlatformControllerGetPlatformRevenue200Response._();

  factory PlatformControllerGetPlatformRevenue200Response([
    void updates(PlatformControllerGetPlatformRevenue200ResponseBuilder b),
  ]) = _$PlatformControllerGetPlatformRevenue200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    PlatformControllerGetPlatformRevenue200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformControllerGetPlatformRevenue200Response>
  get serializer =>
      _$PlatformControllerGetPlatformRevenue200ResponseSerializer();
}

class _$PlatformControllerGetPlatformRevenue200ResponseSerializer
    implements
        PrimitiveSerializer<PlatformControllerGetPlatformRevenue200Response> {
  @override
  final Iterable<Type> types = const [
    PlatformControllerGetPlatformRevenue200Response,
    _$PlatformControllerGetPlatformRevenue200Response,
  ];

  @override
  final String wireName = r'PlatformControllerGetPlatformRevenue200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformControllerGetPlatformRevenue200Response object, {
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
      specifiedType: const FullType(PlatformConvertedRevenueResponseDto),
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
    PlatformControllerGetPlatformRevenue200Response object, {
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
    required PlatformControllerGetPlatformRevenue200ResponseBuilder result,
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
                      PlatformConvertedRevenueResponseDto,
                    ),
                  )
                  as PlatformConvertedRevenueResponseDto;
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
  PlatformControllerGetPlatformRevenue200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformControllerGetPlatformRevenue200ResponseBuilder();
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
