//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/clinical_medication_order_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_controller_list_medication_orders200_response.g.dart';

/// ClinicalControllerListMedicationOrders200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ClinicalControllerListMedicationOrders200Response
    implements
        Built<
          ClinicalControllerListMedicationOrders200Response,
          ClinicalControllerListMedicationOrders200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ClinicalMedicationOrderPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ClinicalControllerListMedicationOrders200Response._();

  factory ClinicalControllerListMedicationOrders200Response([
    void updates(ClinicalControllerListMedicationOrders200ResponseBuilder b),
  ]) = _$ClinicalControllerListMedicationOrders200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ClinicalControllerListMedicationOrders200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalControllerListMedicationOrders200Response>
  get serializer =>
      _$ClinicalControllerListMedicationOrders200ResponseSerializer();
}

class _$ClinicalControllerListMedicationOrders200ResponseSerializer
    implements
        PrimitiveSerializer<ClinicalControllerListMedicationOrders200Response> {
  @override
  final Iterable<Type> types = const [
    ClinicalControllerListMedicationOrders200Response,
    _$ClinicalControllerListMedicationOrders200Response,
  ];

  @override
  final String wireName = r'ClinicalControllerListMedicationOrders200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalControllerListMedicationOrders200Response object, {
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
      specifiedType: const FullType(ClinicalMedicationOrderPageDto),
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
    ClinicalControllerListMedicationOrders200Response object, {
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
    required ClinicalControllerListMedicationOrders200ResponseBuilder result,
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
                      ClinicalMedicationOrderPageDto,
                    ),
                  )
                  as ClinicalMedicationOrderPageDto;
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
  ClinicalControllerListMedicationOrders200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalControllerListMedicationOrders200ResponseBuilder();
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
