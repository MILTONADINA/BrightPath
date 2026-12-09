//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/lms_assignment_journey_delivery_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_controller_deliveries200_response.g.dart';

/// LmsAssignmentJourneyControllerDeliveries200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class LmsAssignmentJourneyControllerDeliveries200Response
    implements
        Built<
          LmsAssignmentJourneyControllerDeliveries200Response,
          LmsAssignmentJourneyControllerDeliveries200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  LmsAssignmentJourneyDeliveryPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  LmsAssignmentJourneyControllerDeliveries200Response._();

  factory LmsAssignmentJourneyControllerDeliveries200Response([
    void updates(LmsAssignmentJourneyControllerDeliveries200ResponseBuilder b),
  ]) = _$LmsAssignmentJourneyControllerDeliveries200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    LmsAssignmentJourneyControllerDeliveries200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyControllerDeliveries200Response>
  get serializer =>
      _$LmsAssignmentJourneyControllerDeliveries200ResponseSerializer();
}

class _$LmsAssignmentJourneyControllerDeliveries200ResponseSerializer
    implements
        PrimitiveSerializer<
          LmsAssignmentJourneyControllerDeliveries200Response
        > {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyControllerDeliveries200Response,
    _$LmsAssignmentJourneyControllerDeliveries200Response,
  ];

  @override
  final String wireName =
      r'LmsAssignmentJourneyControllerDeliveries200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyControllerDeliveries200Response object, {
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
      specifiedType: const FullType(LmsAssignmentJourneyDeliveryPageDto),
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
    LmsAssignmentJourneyControllerDeliveries200Response object, {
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
    required LmsAssignmentJourneyControllerDeliveries200ResponseBuilder result,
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
                      LmsAssignmentJourneyDeliveryPageDto,
                    ),
                  )
                  as LmsAssignmentJourneyDeliveryPageDto;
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
  LmsAssignmentJourneyControllerDeliveries200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyControllerDeliveries200ResponseBuilder();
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
