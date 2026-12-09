//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/conduct_protective_measure_reviewed_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_protective_measure_controller_list_for_incident200_response.g.dart';

/// ConductProtectiveMeasureControllerListForIncident200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ConductProtectiveMeasureControllerListForIncident200Response
    implements
        Built<
          ConductProtectiveMeasureControllerListForIncident200Response,
          ConductProtectiveMeasureControllerListForIncident200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<ConductProtectiveMeasureReviewedView> get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ConductProtectiveMeasureControllerListForIncident200Response._();

  factory ConductProtectiveMeasureControllerListForIncident200Response([
    void updates(
      ConductProtectiveMeasureControllerListForIncident200ResponseBuilder b,
    ),
  ]) = _$ConductProtectiveMeasureControllerListForIncident200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ConductProtectiveMeasureControllerListForIncident200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    ConductProtectiveMeasureControllerListForIncident200Response
  >
  get serializer =>
      _$ConductProtectiveMeasureControllerListForIncident200ResponseSerializer();
}

class _$ConductProtectiveMeasureControllerListForIncident200ResponseSerializer
    implements
        PrimitiveSerializer<
          ConductProtectiveMeasureControllerListForIncident200Response
        > {
  @override
  final Iterable<Type> types = const [
    ConductProtectiveMeasureControllerListForIncident200Response,
    _$ConductProtectiveMeasureControllerListForIncident200Response,
  ];

  @override
  final String wireName =
      r'ConductProtectiveMeasureControllerListForIncident200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductProtectiveMeasureControllerListForIncident200Response object, {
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
        FullType(ConductProtectiveMeasureReviewedView),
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
    ConductProtectiveMeasureControllerListForIncident200Response object, {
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
    required ConductProtectiveMeasureControllerListForIncident200ResponseBuilder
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
                    specifiedType: const FullType(BuiltList, [
                      FullType(ConductProtectiveMeasureReviewedView),
                    ]),
                  )
                  as BuiltList<ConductProtectiveMeasureReviewedView>;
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
  ConductProtectiveMeasureControllerListForIncident200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        ConductProtectiveMeasureControllerListForIncident200ResponseBuilder();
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
