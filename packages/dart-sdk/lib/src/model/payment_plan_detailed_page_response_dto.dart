//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/payment_plan_detailed_response_dto.dart';
import 'package:brightpath_api/src/model/payment_plan_detailed_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_plan_detailed_page_response_dto.g.dart';

/// PaymentPlanDetailedPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class PaymentPlanDetailedPageResponseDto
    implements
        Built<
          PaymentPlanDetailedPageResponseDto,
          PaymentPlanDetailedPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<PaymentPlanDetailedResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  PaymentPlanDetailedPageMetaDto get meta;

  PaymentPlanDetailedPageResponseDto._();

  factory PaymentPlanDetailedPageResponseDto([
    void updates(PaymentPlanDetailedPageResponseDtoBuilder b),
  ]) = _$PaymentPlanDetailedPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentPlanDetailedPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentPlanDetailedPageResponseDto> get serializer =>
      _$PaymentPlanDetailedPageResponseDtoSerializer();
}

class _$PaymentPlanDetailedPageResponseDtoSerializer
    implements PrimitiveSerializer<PaymentPlanDetailedPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    PaymentPlanDetailedPageResponseDto,
    _$PaymentPlanDetailedPageResponseDto,
  ];

  @override
  final String wireName = r'PaymentPlanDetailedPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentPlanDetailedPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(PaymentPlanDetailedResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(PaymentPlanDetailedPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentPlanDetailedPageResponseDto object, {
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
    required PaymentPlanDetailedPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PaymentPlanDetailedResponseDto),
                    ]),
                  )
                  as BuiltList<PaymentPlanDetailedResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PaymentPlanDetailedPageMetaDto,
                    ),
                  )
                  as PaymentPlanDetailedPageMetaDto;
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
  PaymentPlanDetailedPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentPlanDetailedPageResponseDtoBuilder();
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
