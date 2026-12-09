//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_waiver_decision_dto.g.dart';

/// FinanceWaiverDecisionDto
///
/// Properties:
/// * [intentId] - Decision intent id
/// * [decision]
/// * [note]
@BuiltValue()
abstract class FinanceWaiverDecisionDto
    implements
        Built<FinanceWaiverDecisionDto, FinanceWaiverDecisionDtoBuilder> {
  /// Decision intent id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'decision')
  FinanceWaiverDecisionDtoDecisionEnum get decision;
  // enum decisionEnum {  apply,  reject,  };

  @BuiltValueField(wireName: r'note')
  String? get note;

  FinanceWaiverDecisionDto._();

  factory FinanceWaiverDecisionDto([
    void updates(FinanceWaiverDecisionDtoBuilder b),
  ]) = _$FinanceWaiverDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceWaiverDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceWaiverDecisionDto> get serializer =>
      _$FinanceWaiverDecisionDtoSerializer();
}

class _$FinanceWaiverDecisionDtoSerializer
    implements PrimitiveSerializer<FinanceWaiverDecisionDto> {
  @override
  final Iterable<Type> types = const [
    FinanceWaiverDecisionDto,
    _$FinanceWaiverDecisionDto,
  ];

  @override
  final String wireName = r'FinanceWaiverDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceWaiverDecisionDto object, {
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
      specifiedType: const FullType(FinanceWaiverDecisionDtoDecisionEnum),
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
    FinanceWaiverDecisionDto object, {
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
    required FinanceWaiverDecisionDtoBuilder result,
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
                      FinanceWaiverDecisionDtoDecisionEnum,
                    ),
                  )
                  as FinanceWaiverDecisionDtoDecisionEnum;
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
  FinanceWaiverDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceWaiverDecisionDtoBuilder();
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

class FinanceWaiverDecisionDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'apply')
  static const FinanceWaiverDecisionDtoDecisionEnum apply =
      _$financeWaiverDecisionDtoDecisionEnum_apply;
  @BuiltValueEnumConst(wireName: r'reject')
  static const FinanceWaiverDecisionDtoDecisionEnum reject =
      _$financeWaiverDecisionDtoDecisionEnum_reject;

  static Serializer<FinanceWaiverDecisionDtoDecisionEnum> get serializer =>
      _$financeWaiverDecisionDtoDecisionEnumSerializer;

  const FinanceWaiverDecisionDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<FinanceWaiverDecisionDtoDecisionEnum> get values =>
      _$financeWaiverDecisionDtoDecisionEnumValues;
  static FinanceWaiverDecisionDtoDecisionEnum valueOf(String name) =>
      _$financeWaiverDecisionDtoDecisionEnumValueOf(name);
}
