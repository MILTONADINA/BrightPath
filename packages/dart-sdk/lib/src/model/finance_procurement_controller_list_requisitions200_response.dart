//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/requisition_page_response_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_procurement_controller_list_requisitions200_response.g.dart';

/// FinanceProcurementControllerListRequisitions200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class FinanceProcurementControllerListRequisitions200Response
    implements
        Built<
          FinanceProcurementControllerListRequisitions200Response,
          FinanceProcurementControllerListRequisitions200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  RequisitionPageResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  FinanceProcurementControllerListRequisitions200Response._();

  factory FinanceProcurementControllerListRequisitions200Response([
    void updates(
      FinanceProcurementControllerListRequisitions200ResponseBuilder b,
    ),
  ]) = _$FinanceProcurementControllerListRequisitions200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    FinanceProcurementControllerListRequisitions200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceProcurementControllerListRequisitions200Response>
  get serializer =>
      _$FinanceProcurementControllerListRequisitions200ResponseSerializer();
}

class _$FinanceProcurementControllerListRequisitions200ResponseSerializer
    implements
        PrimitiveSerializer<
          FinanceProcurementControllerListRequisitions200Response
        > {
  @override
  final Iterable<Type> types = const [
    FinanceProcurementControllerListRequisitions200Response,
    _$FinanceProcurementControllerListRequisitions200Response,
  ];

  @override
  final String wireName =
      r'FinanceProcurementControllerListRequisitions200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceProcurementControllerListRequisitions200Response object, {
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
      specifiedType: const FullType(RequisitionPageResponseDto),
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
    FinanceProcurementControllerListRequisitions200Response object, {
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
    required FinanceProcurementControllerListRequisitions200ResponseBuilder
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
                    specifiedType: const FullType(RequisitionPageResponseDto),
                  )
                  as RequisitionPageResponseDto;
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
  FinanceProcurementControllerListRequisitions200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        FinanceProcurementControllerListRequisitions200ResponseBuilder();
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
