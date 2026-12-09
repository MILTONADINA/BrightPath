//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_intent_only_dto.g.dart';

/// FinanceAdjustmentsIntentOnlyDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class FinanceAdjustmentsIntentOnlyDto
    implements
        Built<
          FinanceAdjustmentsIntentOnlyDto,
          FinanceAdjustmentsIntentOnlyDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  FinanceAdjustmentsIntentOnlyDto._();

  factory FinanceAdjustmentsIntentOnlyDto([
    void updates(FinanceAdjustmentsIntentOnlyDtoBuilder b),
  ]) = _$FinanceAdjustmentsIntentOnlyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsIntentOnlyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsIntentOnlyDto> get serializer =>
      _$FinanceAdjustmentsIntentOnlyDtoSerializer();
}

class _$FinanceAdjustmentsIntentOnlyDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsIntentOnlyDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsIntentOnlyDto,
    _$FinanceAdjustmentsIntentOnlyDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsIntentOnlyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsIntentOnlyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsIntentOnlyDto object, {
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
    required FinanceAdjustmentsIntentOnlyDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsIntentOnlyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsIntentOnlyDtoBuilder();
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
