//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/clinical_detail_medication_order_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_detail_controller_read_medication_order200_response.g.dart';

/// ClinicalDetailControllerReadMedicationOrder200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ClinicalDetailControllerReadMedicationOrder200Response
    implements
        Built<
          ClinicalDetailControllerReadMedicationOrder200Response,
          ClinicalDetailControllerReadMedicationOrder200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ClinicalDetailMedicationOrderDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ClinicalDetailControllerReadMedicationOrder200Response._();

  factory ClinicalDetailControllerReadMedicationOrder200Response([
    void updates(
      ClinicalDetailControllerReadMedicationOrder200ResponseBuilder b,
    ),
  ]) = _$ClinicalDetailControllerReadMedicationOrder200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ClinicalDetailControllerReadMedicationOrder200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalDetailControllerReadMedicationOrder200Response>
  get serializer =>
      _$ClinicalDetailControllerReadMedicationOrder200ResponseSerializer();
}

class _$ClinicalDetailControllerReadMedicationOrder200ResponseSerializer
    implements
        PrimitiveSerializer<
          ClinicalDetailControllerReadMedicationOrder200Response
        > {
  @override
  final Iterable<Type> types = const [
    ClinicalDetailControllerReadMedicationOrder200Response,
    _$ClinicalDetailControllerReadMedicationOrder200Response,
  ];

  @override
  final String wireName =
      r'ClinicalDetailControllerReadMedicationOrder200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalDetailControllerReadMedicationOrder200Response object, {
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
      specifiedType: const FullType(ClinicalDetailMedicationOrderDto),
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
    ClinicalDetailControllerReadMedicationOrder200Response object, {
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
    required ClinicalDetailControllerReadMedicationOrder200ResponseBuilder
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
                    specifiedType: const FullType(
                      ClinicalDetailMedicationOrderDto,
                    ),
                  )
                  as ClinicalDetailMedicationOrderDto;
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
  ClinicalDetailControllerReadMedicationOrder200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        ClinicalDetailControllerReadMedicationOrder200ResponseBuilder();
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
