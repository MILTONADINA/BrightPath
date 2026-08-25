//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'generate_invoice_dto.g.dart';

/// GenerateInvoiceDto
///
/// Properties:
/// * [planInstanceId] - Plan instance to bill (must be in the tenant)
/// * [billingPeriodStart] - Billing period start (ISO date)
/// * [billingPeriodEnd] - Billing period end (ISO date)
@BuiltValue()
abstract class GenerateInvoiceDto
    implements Built<GenerateInvoiceDto, GenerateInvoiceDtoBuilder> {
  /// Plan instance to bill (must be in the tenant)
  @BuiltValueField(wireName: r'planInstanceId')
  String get planInstanceId;

  /// Billing period start (ISO date)
  @BuiltValueField(wireName: r'billingPeriodStart')
  String get billingPeriodStart;

  /// Billing period end (ISO date)
  @BuiltValueField(wireName: r'billingPeriodEnd')
  String get billingPeriodEnd;

  GenerateInvoiceDto._();

  factory GenerateInvoiceDto([void updates(GenerateInvoiceDtoBuilder b)]) =
      _$GenerateInvoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GenerateInvoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GenerateInvoiceDto> get serializer =>
      _$GenerateInvoiceDtoSerializer();
}

class _$GenerateInvoiceDtoSerializer
    implements PrimitiveSerializer<GenerateInvoiceDto> {
  @override
  final Iterable<Type> types = const [GenerateInvoiceDto, _$GenerateInvoiceDto];

  @override
  final String wireName = r'GenerateInvoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GenerateInvoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'planInstanceId';
    yield serializers.serialize(
      object.planInstanceId,
      specifiedType: const FullType(String),
    );
    yield r'billingPeriodStart';
    yield serializers.serialize(
      object.billingPeriodStart,
      specifiedType: const FullType(String),
    );
    yield r'billingPeriodEnd';
    yield serializers.serialize(
      object.billingPeriodEnd,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GenerateInvoiceDto object, {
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
    required GenerateInvoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'planInstanceId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.planInstanceId = valueDes;
          break;
        case r'billingPeriodStart':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.billingPeriodStart = valueDes;
          break;
        case r'billingPeriodEnd':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.billingPeriodEnd = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GenerateInvoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GenerateInvoiceDtoBuilder();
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
