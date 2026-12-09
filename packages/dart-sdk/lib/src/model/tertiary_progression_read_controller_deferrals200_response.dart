//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/tertiary_deferral_page_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_progression_read_controller_deferrals200_response.g.dart';

/// TertiaryProgressionReadControllerDeferrals200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TertiaryProgressionReadControllerDeferrals200Response
    implements
        Built<
          TertiaryProgressionReadControllerDeferrals200Response,
          TertiaryProgressionReadControllerDeferrals200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TertiaryDeferralPageView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TertiaryProgressionReadControllerDeferrals200Response._();

  factory TertiaryProgressionReadControllerDeferrals200Response([
    void updates(
      TertiaryProgressionReadControllerDeferrals200ResponseBuilder b,
    ),
  ]) = _$TertiaryProgressionReadControllerDeferrals200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TertiaryProgressionReadControllerDeferrals200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryProgressionReadControllerDeferrals200Response>
  get serializer =>
      _$TertiaryProgressionReadControllerDeferrals200ResponseSerializer();
}

class _$TertiaryProgressionReadControllerDeferrals200ResponseSerializer
    implements
        PrimitiveSerializer<
          TertiaryProgressionReadControllerDeferrals200Response
        > {
  @override
  final Iterable<Type> types = const [
    TertiaryProgressionReadControllerDeferrals200Response,
    _$TertiaryProgressionReadControllerDeferrals200Response,
  ];

  @override
  final String wireName =
      r'TertiaryProgressionReadControllerDeferrals200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryProgressionReadControllerDeferrals200Response object, {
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
      specifiedType: const FullType(TertiaryDeferralPageView),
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
    TertiaryProgressionReadControllerDeferrals200Response object, {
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
    required TertiaryProgressionReadControllerDeferrals200ResponseBuilder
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
                    specifiedType: const FullType(TertiaryDeferralPageView),
                  )
                  as TertiaryDeferralPageView;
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
  TertiaryProgressionReadControllerDeferrals200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TertiaryProgressionReadControllerDeferrals200ResponseBuilder();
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
