//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_missed_installment_dto.g.dart';

/// FinanceAdjustmentsMissedInstallmentDto
///
/// Properties:
/// * [intentId]
/// * [dueOn]
/// * [note]
@BuiltValue()
abstract class FinanceAdjustmentsMissedInstallmentDto
    implements
        Built<
          FinanceAdjustmentsMissedInstallmentDto,
          FinanceAdjustmentsMissedInstallmentDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'due_on')
  String get dueOn;

  @BuiltValueField(wireName: r'note')
  String? get note;

  FinanceAdjustmentsMissedInstallmentDto._();

  factory FinanceAdjustmentsMissedInstallmentDto([
    void updates(FinanceAdjustmentsMissedInstallmentDtoBuilder b),
  ]) = _$FinanceAdjustmentsMissedInstallmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsMissedInstallmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsMissedInstallmentDto> get serializer =>
      _$FinanceAdjustmentsMissedInstallmentDtoSerializer();
}

class _$FinanceAdjustmentsMissedInstallmentDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsMissedInstallmentDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsMissedInstallmentDto,
    _$FinanceAdjustmentsMissedInstallmentDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsMissedInstallmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsMissedInstallmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'due_on';
    yield serializers.serialize(
      object.dueOn,
      specifiedType: const FullType(String),
    );
    if (object.note != null) {
      yield r'note';
      yield serializers.serialize(
        object.note,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsMissedInstallmentDto object, {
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
    required FinanceAdjustmentsMissedInstallmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'due_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dueOn = valueDes;
          break;
        case r'note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.note = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsMissedInstallmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsMissedInstallmentDtoBuilder();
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
