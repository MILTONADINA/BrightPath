//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/platform_outstanding_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_revenue_controller_get_outstanding200_response.g.dart';

/// PlatformRevenueControllerGetOutstanding200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class PlatformRevenueControllerGetOutstanding200Response
    implements
        Built<
          PlatformRevenueControllerGetOutstanding200Response,
          PlatformRevenueControllerGetOutstanding200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<PlatformOutstandingResponseDto> get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  PlatformRevenueControllerGetOutstanding200Response._();

  factory PlatformRevenueControllerGetOutstanding200Response([
    void updates(PlatformRevenueControllerGetOutstanding200ResponseBuilder b),
  ]) = _$PlatformRevenueControllerGetOutstanding200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    PlatformRevenueControllerGetOutstanding200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformRevenueControllerGetOutstanding200Response>
  get serializer =>
      _$PlatformRevenueControllerGetOutstanding200ResponseSerializer();
}

class _$PlatformRevenueControllerGetOutstanding200ResponseSerializer
    implements
        PrimitiveSerializer<
          PlatformRevenueControllerGetOutstanding200Response
        > {
  @override
  final Iterable<Type> types = const [
    PlatformRevenueControllerGetOutstanding200Response,
    _$PlatformRevenueControllerGetOutstanding200Response,
  ];

  @override
  final String wireName = r'PlatformRevenueControllerGetOutstanding200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformRevenueControllerGetOutstanding200Response object, {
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
      specifiedType: const FullType(BuiltList, [
        FullType(PlatformOutstandingResponseDto),
      ]),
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
    PlatformRevenueControllerGetOutstanding200Response object, {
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
    required PlatformRevenueControllerGetOutstanding200ResponseBuilder result,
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
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlatformOutstandingResponseDto),
                    ]),
                  )
                  as BuiltList<PlatformOutstandingResponseDto>;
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
  PlatformRevenueControllerGetOutstanding200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformRevenueControllerGetOutstanding200ResponseBuilder();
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
