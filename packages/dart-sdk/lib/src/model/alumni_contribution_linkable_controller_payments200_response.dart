//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/linkable_payment_page_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_linkable_controller_payments200_response.g.dart';

/// AlumniContributionLinkableControllerPayments200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AlumniContributionLinkableControllerPayments200Response
    implements
        Built<AlumniContributionLinkableControllerPayments200Response,
            AlumniContributionLinkableControllerPayments200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  LinkablePaymentPageView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AlumniContributionLinkableControllerPayments200Response._();

  factory AlumniContributionLinkableControllerPayments200Response(
      [void updates(
          AlumniContributionLinkableControllerPayments200ResponseBuilder
              b)]) = _$AlumniContributionLinkableControllerPayments200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          AlumniContributionLinkableControllerPayments200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionLinkableControllerPayments200Response>
      get serializer =>
          _$AlumniContributionLinkableControllerPayments200ResponseSerializer();
}

class _$AlumniContributionLinkableControllerPayments200ResponseSerializer
    implements
        PrimitiveSerializer<
            AlumniContributionLinkableControllerPayments200Response> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionLinkableControllerPayments200Response,
    _$AlumniContributionLinkableControllerPayments200Response
  ];

  @override
  final String wireName =
      r'AlumniContributionLinkableControllerPayments200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionLinkableControllerPayments200Response object, {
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
      specifiedType: const FullType(LinkablePaymentPageView),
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
    AlumniContributionLinkableControllerPayments200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AlumniContributionLinkableControllerPayments200ResponseBuilder
        result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LinkablePaymentPageView),
          ) as LinkablePaymentPageView;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BrightPathResponseMeta),
          ) as BrightPathResponseMeta;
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
  AlumniContributionLinkableControllerPayments200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AlumniContributionLinkableControllerPayments200ResponseBuilder();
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
