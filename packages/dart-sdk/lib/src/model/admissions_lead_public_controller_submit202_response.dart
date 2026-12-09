//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/admissions_lead_acknowledgement_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_lead_public_controller_submit202_response.g.dart';

/// AdmissionsLeadPublicControllerSubmit202Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AdmissionsLeadPublicControllerSubmit202Response
    implements
        Built<
          AdmissionsLeadPublicControllerSubmit202Response,
          AdmissionsLeadPublicControllerSubmit202ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AdmissionsLeadAcknowledgementDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AdmissionsLeadPublicControllerSubmit202Response._();

  factory AdmissionsLeadPublicControllerSubmit202Response([
    void updates(AdmissionsLeadPublicControllerSubmit202ResponseBuilder b),
  ]) = _$AdmissionsLeadPublicControllerSubmit202Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AdmissionsLeadPublicControllerSubmit202ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsLeadPublicControllerSubmit202Response>
  get serializer =>
      _$AdmissionsLeadPublicControllerSubmit202ResponseSerializer();
}

class _$AdmissionsLeadPublicControllerSubmit202ResponseSerializer
    implements
        PrimitiveSerializer<AdmissionsLeadPublicControllerSubmit202Response> {
  @override
  final Iterable<Type> types = const [
    AdmissionsLeadPublicControllerSubmit202Response,
    _$AdmissionsLeadPublicControllerSubmit202Response,
  ];

  @override
  final String wireName = r'AdmissionsLeadPublicControllerSubmit202Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsLeadPublicControllerSubmit202Response object, {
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
      specifiedType: const FullType(AdmissionsLeadAcknowledgementDto),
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
    AdmissionsLeadPublicControllerSubmit202Response object, {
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
    required AdmissionsLeadPublicControllerSubmit202ResponseBuilder result,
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
                      AdmissionsLeadAcknowledgementDto,
                    ),
                  )
                  as AdmissionsLeadAcknowledgementDto;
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
  AdmissionsLeadPublicControllerSubmit202Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsLeadPublicControllerSubmit202ResponseBuilder();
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
