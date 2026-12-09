//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_bank_export_create_dto.g.dart';

/// PayrollBankExportCreateDto
///
/// Properties:
/// * [intentId] - Idempotency intent (intent_id); a repeat returns the export it already produced
@BuiltValue()
abstract class PayrollBankExportCreateDto
    implements
        Built<PayrollBankExportCreateDto, PayrollBankExportCreateDtoBuilder> {
  /// Idempotency intent (intent_id); a repeat returns the export it already produced
  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  PayrollBankExportCreateDto._();

  factory PayrollBankExportCreateDto([
    void updates(PayrollBankExportCreateDtoBuilder b),
  ]) = _$PayrollBankExportCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollBankExportCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollBankExportCreateDto> get serializer =>
      _$PayrollBankExportCreateDtoSerializer();
}

class _$PayrollBankExportCreateDtoSerializer
    implements PrimitiveSerializer<PayrollBankExportCreateDto> {
  @override
  final Iterable<Type> types = const [
    PayrollBankExportCreateDto,
    _$PayrollBankExportCreateDto,
  ];

  @override
  final String wireName = r'PayrollBankExportCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollBankExportCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollBankExportCreateDto object, {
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
    required PayrollBankExportCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollBankExportCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollBankExportCreateDtoBuilder();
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
