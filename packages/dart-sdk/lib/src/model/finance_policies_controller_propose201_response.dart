//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/finance_adjustments_plan_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_policies_controller_propose201_response.g.dart';

/// FinancePoliciesControllerPropose201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class FinancePoliciesControllerPropose201Response
    implements
        Built<
          FinancePoliciesControllerPropose201Response,
          FinancePoliciesControllerPropose201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  FinanceAdjustmentsPlanResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  FinancePoliciesControllerPropose201Response._();

  factory FinancePoliciesControllerPropose201Response([
    void updates(FinancePoliciesControllerPropose201ResponseBuilder b),
  ]) = _$FinancePoliciesControllerPropose201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinancePoliciesControllerPropose201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinancePoliciesControllerPropose201Response>
  get serializer => _$FinancePoliciesControllerPropose201ResponseSerializer();
}

class _$FinancePoliciesControllerPropose201ResponseSerializer
    implements
        PrimitiveSerializer<FinancePoliciesControllerPropose201Response> {
  @override
  final Iterable<Type> types = const [
    FinancePoliciesControllerPropose201Response,
    _$FinancePoliciesControllerPropose201Response,
  ];

  @override
  final String wireName = r'FinancePoliciesControllerPropose201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinancePoliciesControllerPropose201Response object, {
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
      specifiedType: const FullType(FinanceAdjustmentsPlanResponseDto),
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
    FinancePoliciesControllerPropose201Response object, {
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
    required FinancePoliciesControllerPropose201ResponseBuilder result,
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
                      FinanceAdjustmentsPlanResponseDto,
                    ),
                  )
                  as FinanceAdjustmentsPlanResponseDto;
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
  FinancePoliciesControllerPropose201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinancePoliciesControllerPropose201ResponseBuilder();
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
