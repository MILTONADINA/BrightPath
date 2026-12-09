//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_dispute_resolve_dto.g.dart';

/// FinanceDisputeResolveDto
///
/// Properties:
/// * [intentId]
/// * [outcome]
/// * [reason]
/// * [expectedVersion] - Version the resolver saw (compare-and-set)
@BuiltValue()
abstract class FinanceDisputeResolveDto
    implements
        Built<FinanceDisputeResolveDto, FinanceDisputeResolveDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  FinanceDisputeResolveDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  upheld,  rejected,  withdrawn,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Version the resolver saw (compare-and-set)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  FinanceDisputeResolveDto._();

  factory FinanceDisputeResolveDto([
    void updates(FinanceDisputeResolveDtoBuilder b),
  ]) = _$FinanceDisputeResolveDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceDisputeResolveDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceDisputeResolveDto> get serializer =>
      _$FinanceDisputeResolveDtoSerializer();
}

class _$FinanceDisputeResolveDtoSerializer
    implements PrimitiveSerializer<FinanceDisputeResolveDto> {
  @override
  final Iterable<Type> types = const [
    FinanceDisputeResolveDto,
    _$FinanceDisputeResolveDto,
  ];

  @override
  final String wireName = r'FinanceDisputeResolveDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceDisputeResolveDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(FinanceDisputeResolveDtoOutcomeEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceDisputeResolveDto object, {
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
    required FinanceDisputeResolveDtoBuilder result,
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceDisputeResolveDtoOutcomeEnum,
                    ),
                  )
                  as FinanceDisputeResolveDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceDisputeResolveDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceDisputeResolveDtoBuilder();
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

class FinanceDisputeResolveDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const FinanceDisputeResolveDtoOutcomeEnum upheld =
      _$financeDisputeResolveDtoOutcomeEnum_upheld;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const FinanceDisputeResolveDtoOutcomeEnum rejected =
      _$financeDisputeResolveDtoOutcomeEnum_rejected;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const FinanceDisputeResolveDtoOutcomeEnum withdrawn =
      _$financeDisputeResolveDtoOutcomeEnum_withdrawn;

  static Serializer<FinanceDisputeResolveDtoOutcomeEnum> get serializer =>
      _$financeDisputeResolveDtoOutcomeEnumSerializer;

  const FinanceDisputeResolveDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<FinanceDisputeResolveDtoOutcomeEnum> get values =>
      _$financeDisputeResolveDtoOutcomeEnumValues;
  static FinanceDisputeResolveDtoOutcomeEnum valueOf(String name) =>
      _$financeDisputeResolveDtoOutcomeEnumValueOf(name);
}
