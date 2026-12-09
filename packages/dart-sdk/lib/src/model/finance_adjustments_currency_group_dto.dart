//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_adjustments_money_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_currency_group_dto.g.dart';

/// FinanceAdjustmentsCurrencyGroupDto
///
/// Properties:
/// * [currency]
/// * [settled]
/// * [approvedAdjustments]
/// * [netSettled]
/// * [pendingAdjustments]
/// * [disputed] - Untracked: no dispute facts exist yet
/// * [indeterminate] - Untracked: no provider facts exist yet
@BuiltValue()
abstract class FinanceAdjustmentsCurrencyGroupDto
    implements
        Built<
          FinanceAdjustmentsCurrencyGroupDto,
          FinanceAdjustmentsCurrencyGroupDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'settled')
  FinanceAdjustmentsMoneyDto get settled;

  @BuiltValueField(wireName: r'approved_adjustments')
  FinanceAdjustmentsMoneyDto get approvedAdjustments;

  @BuiltValueField(wireName: r'net_settled')
  FinanceAdjustmentsMoneyDto get netSettled;

  @BuiltValueField(wireName: r'pending_adjustments')
  FinanceAdjustmentsMoneyDto get pendingAdjustments;

  /// Untracked: no dispute facts exist yet
  @BuiltValueField(wireName: r'disputed')
  FinanceAdjustmentsMoneyDto? get disputed;

  /// Untracked: no provider facts exist yet
  @BuiltValueField(wireName: r'indeterminate')
  FinanceAdjustmentsMoneyDto? get indeterminate;

  FinanceAdjustmentsCurrencyGroupDto._();

  factory FinanceAdjustmentsCurrencyGroupDto([
    void updates(FinanceAdjustmentsCurrencyGroupDtoBuilder b),
  ]) = _$FinanceAdjustmentsCurrencyGroupDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsCurrencyGroupDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsCurrencyGroupDto> get serializer =>
      _$FinanceAdjustmentsCurrencyGroupDtoSerializer();
}

class _$FinanceAdjustmentsCurrencyGroupDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsCurrencyGroupDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsCurrencyGroupDto,
    _$FinanceAdjustmentsCurrencyGroupDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsCurrencyGroupDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsCurrencyGroupDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'settled';
    yield serializers.serialize(
      object.settled,
      specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
    );
    yield r'approved_adjustments';
    yield serializers.serialize(
      object.approvedAdjustments,
      specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
    );
    yield r'net_settled';
    yield serializers.serialize(
      object.netSettled,
      specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
    );
    yield r'pending_adjustments';
    yield serializers.serialize(
      object.pendingAdjustments,
      specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
    );
    yield r'disputed';
    yield object.disputed == null
        ? null
        : serializers.serialize(
            object.disputed,
            specifiedType: const FullType.nullable(FinanceAdjustmentsMoneyDto),
          );
    yield r'indeterminate';
    yield object.indeterminate == null
        ? null
        : serializers.serialize(
            object.indeterminate,
            specifiedType: const FullType.nullable(FinanceAdjustmentsMoneyDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsCurrencyGroupDto object, {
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
    required FinanceAdjustmentsCurrencyGroupDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'settled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
                  )
                  as FinanceAdjustmentsMoneyDto;
          result.settled.replace(valueDes);
          break;
        case r'approved_adjustments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
                  )
                  as FinanceAdjustmentsMoneyDto;
          result.approvedAdjustments.replace(valueDes);
          break;
        case r'net_settled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
                  )
                  as FinanceAdjustmentsMoneyDto;
          result.netSettled.replace(valueDes);
          break;
        case r'pending_adjustments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
                  )
                  as FinanceAdjustmentsMoneyDto;
          result.pendingAdjustments.replace(valueDes);
          break;
        case r'disputed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      FinanceAdjustmentsMoneyDto,
                    ),
                  )
                  as FinanceAdjustmentsMoneyDto?;
          if (valueDes == null) continue;
          result.disputed.replace(valueDes);
          break;
        case r'indeterminate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      FinanceAdjustmentsMoneyDto,
                    ),
                  )
                  as FinanceAdjustmentsMoneyDto?;
          if (valueDes == null) continue;
          result.indeterminate.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsCurrencyGroupDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsCurrencyGroupDtoBuilder();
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
