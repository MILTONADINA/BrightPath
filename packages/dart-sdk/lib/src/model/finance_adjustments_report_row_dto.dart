//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_adjustments_money_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_report_row_dto.g.dart';

/// FinanceAdjustmentsReportRowDto
///
/// Properties:
/// * [settlementId]
/// * [kind]
/// * [reference]
/// * [payerRef]
/// * [payerText]
/// * [capturedOn]
/// * [money]
@BuiltValue()
abstract class FinanceAdjustmentsReportRowDto
    implements
        Built<FinanceAdjustmentsReportRowDto,
            FinanceAdjustmentsReportRowDtoBuilder> {
  @BuiltValueField(wireName: r'settlement_id')
  String get settlementId;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'reference')
  String get reference;

  @BuiltValueField(wireName: r'payer_ref')
  String? get payerRef;

  @BuiltValueField(wireName: r'payer_text')
  String? get payerText;

  @BuiltValueField(wireName: r'captured_on')
  String get capturedOn;

  @BuiltValueField(wireName: r'money')
  FinanceAdjustmentsMoneyDto get money;

  FinanceAdjustmentsReportRowDto._();

  factory FinanceAdjustmentsReportRowDto(
          [void updates(FinanceAdjustmentsReportRowDtoBuilder b)]) =
      _$FinanceAdjustmentsReportRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsReportRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsReportRowDto> get serializer =>
      _$FinanceAdjustmentsReportRowDtoSerializer();
}

class _$FinanceAdjustmentsReportRowDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsReportRowDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsReportRowDto,
    _$FinanceAdjustmentsReportRowDto
  ];

  @override
  final String wireName = r'FinanceAdjustmentsReportRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsReportRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'settlement_id';
    yield serializers.serialize(
      object.settlementId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'reference';
    yield serializers.serialize(
      object.reference,
      specifiedType: const FullType(String),
    );
    yield r'payer_ref';
    yield object.payerRef == null
        ? null
        : serializers.serialize(
            object.payerRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'payer_text';
    yield object.payerText == null
        ? null
        : serializers.serialize(
            object.payerText,
            specifiedType: const FullType.nullable(String),
          );
    yield r'captured_on';
    yield serializers.serialize(
      object.capturedOn,
      specifiedType: const FullType(String),
    );
    yield r'money';
    yield serializers.serialize(
      object.money,
      specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsReportRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required FinanceAdjustmentsReportRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'settlement_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.settlementId = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.kind = valueDes;
          break;
        case r'reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reference = valueDes;
          break;
        case r'payer_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.payerRef = valueDes;
          break;
        case r'payer_text':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.payerText = valueDes;
          break;
        case r'captured_on':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.capturedOn = valueDes;
          break;
        case r'money':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
          ) as FinanceAdjustmentsMoneyDto;
          result.money.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsReportRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsReportRowDtoBuilder();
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
