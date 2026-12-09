//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_decide_correction_dto.g.dart';

/// FinanceAdjustmentsDecideCorrectionDto
///
/// Properties:
/// * [intentId]
/// * [decision]
/// * [note]
@BuiltValue()
abstract class FinanceAdjustmentsDecideCorrectionDto
    implements
        Built<
          FinanceAdjustmentsDecideCorrectionDto,
          FinanceAdjustmentsDecideCorrectionDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'decision')
  FinanceAdjustmentsDecideCorrectionDtoDecisionEnum get decision;
  // enum decisionEnum {  approved,  refused,  };

  @BuiltValueField(wireName: r'note')
  String? get note;

  FinanceAdjustmentsDecideCorrectionDto._();

  factory FinanceAdjustmentsDecideCorrectionDto([
    void updates(FinanceAdjustmentsDecideCorrectionDtoBuilder b),
  ]) = _$FinanceAdjustmentsDecideCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsDecideCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsDecideCorrectionDto> get serializer =>
      _$FinanceAdjustmentsDecideCorrectionDtoSerializer();
}

class _$FinanceAdjustmentsDecideCorrectionDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsDecideCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsDecideCorrectionDto,
    _$FinanceAdjustmentsDecideCorrectionDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsDecideCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsDecideCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(
        FinanceAdjustmentsDecideCorrectionDtoDecisionEnum,
      ),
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
    FinanceAdjustmentsDecideCorrectionDto object, {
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
    required FinanceAdjustmentsDecideCorrectionDtoBuilder result,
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
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsDecideCorrectionDtoDecisionEnum,
                    ),
                  )
                  as FinanceAdjustmentsDecideCorrectionDtoDecisionEnum;
          result.decision = valueDes;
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
  FinanceAdjustmentsDecideCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsDecideCorrectionDtoBuilder();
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

class FinanceAdjustmentsDecideCorrectionDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved')
  static const FinanceAdjustmentsDecideCorrectionDtoDecisionEnum approved =
      _$financeAdjustmentsDecideCorrectionDtoDecisionEnum_approved;
  @BuiltValueEnumConst(wireName: r'refused')
  static const FinanceAdjustmentsDecideCorrectionDtoDecisionEnum refused =
      _$financeAdjustmentsDecideCorrectionDtoDecisionEnum_refused;

  static Serializer<FinanceAdjustmentsDecideCorrectionDtoDecisionEnum>
  get serializer =>
      _$financeAdjustmentsDecideCorrectionDtoDecisionEnumSerializer;

  const FinanceAdjustmentsDecideCorrectionDtoDecisionEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsDecideCorrectionDtoDecisionEnum>
  get values => _$financeAdjustmentsDecideCorrectionDtoDecisionEnumValues;
  static FinanceAdjustmentsDecideCorrectionDtoDecisionEnum valueOf(
    String name,
  ) => _$financeAdjustmentsDecideCorrectionDtoDecisionEnumValueOf(name);
}
