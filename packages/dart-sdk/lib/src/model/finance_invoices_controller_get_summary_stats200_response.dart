//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_summary_stats_response_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_invoices_controller_get_summary_stats200_response.g.dart';

/// FinanceInvoicesControllerGetSummaryStats200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class FinanceInvoicesControllerGetSummaryStats200Response
    implements
        Built<
          FinanceInvoicesControllerGetSummaryStats200Response,
          FinanceInvoicesControllerGetSummaryStats200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  FinanceSummaryStatsResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  FinanceInvoicesControllerGetSummaryStats200Response._();

  factory FinanceInvoicesControllerGetSummaryStats200Response([
    void updates(FinanceInvoicesControllerGetSummaryStats200ResponseBuilder b),
  ]) = _$FinanceInvoicesControllerGetSummaryStats200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    FinanceInvoicesControllerGetSummaryStats200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceInvoicesControllerGetSummaryStats200Response>
  get serializer =>
      _$FinanceInvoicesControllerGetSummaryStats200ResponseSerializer();
}

class _$FinanceInvoicesControllerGetSummaryStats200ResponseSerializer
    implements
        PrimitiveSerializer<
          FinanceInvoicesControllerGetSummaryStats200Response
        > {
  @override
  final Iterable<Type> types = const [
    FinanceInvoicesControllerGetSummaryStats200Response,
    _$FinanceInvoicesControllerGetSummaryStats200Response,
  ];

  @override
  final String wireName =
      r'FinanceInvoicesControllerGetSummaryStats200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceInvoicesControllerGetSummaryStats200Response object, {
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
      specifiedType: const FullType(FinanceSummaryStatsResponseDto),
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
    FinanceInvoicesControllerGetSummaryStats200Response object, {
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
    required FinanceInvoicesControllerGetSummaryStats200ResponseBuilder result,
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
                      FinanceSummaryStatsResponseDto,
                    ),
                  )
                  as FinanceSummaryStatsResponseDto;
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
  FinanceInvoicesControllerGetSummaryStats200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceInvoicesControllerGetSummaryStats200ResponseBuilder();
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
