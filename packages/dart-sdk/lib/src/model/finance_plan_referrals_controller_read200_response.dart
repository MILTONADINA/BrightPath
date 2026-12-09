//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/finance_adjustments_referral_disclosure_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_plan_referrals_controller_read200_response.g.dart';

/// FinancePlanReferralsControllerRead200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class FinancePlanReferralsControllerRead200Response
    implements
        Built<
          FinancePlanReferralsControllerRead200Response,
          FinancePlanReferralsControllerRead200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  FinanceAdjustmentsReferralDisclosureDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  FinancePlanReferralsControllerRead200Response._();

  factory FinancePlanReferralsControllerRead200Response([
    void updates(FinancePlanReferralsControllerRead200ResponseBuilder b),
  ]) = _$FinancePlanReferralsControllerRead200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    FinancePlanReferralsControllerRead200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinancePlanReferralsControllerRead200Response>
  get serializer => _$FinancePlanReferralsControllerRead200ResponseSerializer();
}

class _$FinancePlanReferralsControllerRead200ResponseSerializer
    implements
        PrimitiveSerializer<FinancePlanReferralsControllerRead200Response> {
  @override
  final Iterable<Type> types = const [
    FinancePlanReferralsControllerRead200Response,
    _$FinancePlanReferralsControllerRead200Response,
  ];

  @override
  final String wireName = r'FinancePlanReferralsControllerRead200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinancePlanReferralsControllerRead200Response object, {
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
      specifiedType: const FullType(FinanceAdjustmentsReferralDisclosureDto),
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
    FinancePlanReferralsControllerRead200Response object, {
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
    required FinancePlanReferralsControllerRead200ResponseBuilder result,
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
                      FinanceAdjustmentsReferralDisclosureDto,
                    ),
                  )
                  as FinanceAdjustmentsReferralDisclosureDto;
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
  FinancePlanReferralsControllerRead200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinancePlanReferralsControllerRead200ResponseBuilder();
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
