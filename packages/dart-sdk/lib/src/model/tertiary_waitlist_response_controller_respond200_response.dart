//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/waitlist_offer_response_result_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_waitlist_response_controller_respond200_response.g.dart';

/// TertiaryWaitlistResponseControllerRespond200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TertiaryWaitlistResponseControllerRespond200Response
    implements
        Built<
          TertiaryWaitlistResponseControllerRespond200Response,
          TertiaryWaitlistResponseControllerRespond200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  WaitlistOfferResponseResultDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TertiaryWaitlistResponseControllerRespond200Response._();

  factory TertiaryWaitlistResponseControllerRespond200Response([
    void updates(TertiaryWaitlistResponseControllerRespond200ResponseBuilder b),
  ]) = _$TertiaryWaitlistResponseControllerRespond200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TertiaryWaitlistResponseControllerRespond200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryWaitlistResponseControllerRespond200Response>
  get serializer =>
      _$TertiaryWaitlistResponseControllerRespond200ResponseSerializer();
}

class _$TertiaryWaitlistResponseControllerRespond200ResponseSerializer
    implements
        PrimitiveSerializer<
          TertiaryWaitlistResponseControllerRespond200Response
        > {
  @override
  final Iterable<Type> types = const [
    TertiaryWaitlistResponseControllerRespond200Response,
    _$TertiaryWaitlistResponseControllerRespond200Response,
  ];

  @override
  final String wireName =
      r'TertiaryWaitlistResponseControllerRespond200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryWaitlistResponseControllerRespond200Response object, {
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
      specifiedType: const FullType(WaitlistOfferResponseResultDto),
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
    TertiaryWaitlistResponseControllerRespond200Response object, {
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
    required TertiaryWaitlistResponseControllerRespond200ResponseBuilder result,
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
                      WaitlistOfferResponseResultDto,
                    ),
                  )
                  as WaitlistOfferResponseResultDto;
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
  TertiaryWaitlistResponseControllerRespond200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TertiaryWaitlistResponseControllerRespond200ResponseBuilder();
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
