//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/tertiary_admission_offer_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_admission_read_controller_case_offer200_response.g.dart';

/// TertiaryAdmissionReadControllerCaseOffer200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TertiaryAdmissionReadControllerCaseOffer200Response
    implements
        Built<
          TertiaryAdmissionReadControllerCaseOffer200Response,
          TertiaryAdmissionReadControllerCaseOffer200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TertiaryAdmissionOfferView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TertiaryAdmissionReadControllerCaseOffer200Response._();

  factory TertiaryAdmissionReadControllerCaseOffer200Response([
    void updates(TertiaryAdmissionReadControllerCaseOffer200ResponseBuilder b),
  ]) = _$TertiaryAdmissionReadControllerCaseOffer200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TertiaryAdmissionReadControllerCaseOffer200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAdmissionReadControllerCaseOffer200Response>
  get serializer =>
      _$TertiaryAdmissionReadControllerCaseOffer200ResponseSerializer();
}

class _$TertiaryAdmissionReadControllerCaseOffer200ResponseSerializer
    implements
        PrimitiveSerializer<
          TertiaryAdmissionReadControllerCaseOffer200Response
        > {
  @override
  final Iterable<Type> types = const [
    TertiaryAdmissionReadControllerCaseOffer200Response,
    _$TertiaryAdmissionReadControllerCaseOffer200Response,
  ];

  @override
  final String wireName =
      r'TertiaryAdmissionReadControllerCaseOffer200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAdmissionReadControllerCaseOffer200Response object, {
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
      specifiedType: const FullType(TertiaryAdmissionOfferView),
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
    TertiaryAdmissionReadControllerCaseOffer200Response object, {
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
    required TertiaryAdmissionReadControllerCaseOffer200ResponseBuilder result,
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
                    specifiedType: const FullType(TertiaryAdmissionOfferView),
                  )
                  as TertiaryAdmissionOfferView;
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
  TertiaryAdmissionReadControllerCaseOffer200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAdmissionReadControllerCaseOffer200ResponseBuilder();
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
