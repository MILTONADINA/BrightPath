//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_adjustments_plan_installment_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_plan_response_dto.g.dart';

/// FinanceAdjustmentsPlanResponseDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [supersedesId]
/// * [currency]
/// * [totalMinor]
/// * [installments]
/// * [successorId] - Agreement that superseded this one
/// * [replayed]
@BuiltValue()
abstract class FinanceAdjustmentsPlanResponseDto
    implements
        Built<
          FinanceAdjustmentsPlanResponseDto,
          FinanceAdjustmentsPlanResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  FinanceAdjustmentsPlanResponseDtoStateEnum get state;
  // enum stateEnum {  proposed,  agreed,  review,  superseded,  };

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'total_minor')
  String get totalMinor;

  @BuiltValueField(wireName: r'installments')
  BuiltList<FinanceAdjustmentsPlanInstallmentDto> get installments;

  /// Agreement that superseded this one
  @BuiltValueField(wireName: r'successor_id')
  String? get successorId;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  FinanceAdjustmentsPlanResponseDto._();

  factory FinanceAdjustmentsPlanResponseDto([
    void updates(FinanceAdjustmentsPlanResponseDtoBuilder b),
  ]) = _$FinanceAdjustmentsPlanResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsPlanResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsPlanResponseDto> get serializer =>
      _$FinanceAdjustmentsPlanResponseDtoSerializer();
}

class _$FinanceAdjustmentsPlanResponseDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsPlanResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsPlanResponseDto,
    _$FinanceAdjustmentsPlanResponseDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsPlanResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsPlanResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(FinanceAdjustmentsPlanResponseDtoStateEnum),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'total_minor';
    yield serializers.serialize(
      object.totalMinor,
      specifiedType: const FullType(String),
    );
    yield r'installments';
    yield serializers.serialize(
      object.installments,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceAdjustmentsPlanInstallmentDto),
      ]),
    );
    yield r'successor_id';
    yield object.successorId == null
        ? null
        : serializers.serialize(
            object.successorId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsPlanResponseDto object, {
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
    required FinanceAdjustmentsPlanResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsPlanResponseDtoStateEnum,
                    ),
                  )
                  as FinanceAdjustmentsPlanResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'total_minor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalMinor = valueDes;
          break;
        case r'installments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FinanceAdjustmentsPlanInstallmentDto),
                    ]),
                  )
                  as BuiltList<FinanceAdjustmentsPlanInstallmentDto>;
          result.installments.replace(valueDes);
          break;
        case r'successor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.successorId = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsPlanResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsPlanResponseDtoBuilder();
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

class FinanceAdjustmentsPlanResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'proposed')
  static const FinanceAdjustmentsPlanResponseDtoStateEnum proposed =
      _$financeAdjustmentsPlanResponseDtoStateEnum_proposed;
  @BuiltValueEnumConst(wireName: r'agreed')
  static const FinanceAdjustmentsPlanResponseDtoStateEnum agreed =
      _$financeAdjustmentsPlanResponseDtoStateEnum_agreed;
  @BuiltValueEnumConst(wireName: r'review')
  static const FinanceAdjustmentsPlanResponseDtoStateEnum review =
      _$financeAdjustmentsPlanResponseDtoStateEnum_review;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const FinanceAdjustmentsPlanResponseDtoStateEnum superseded =
      _$financeAdjustmentsPlanResponseDtoStateEnum_superseded;

  static Serializer<FinanceAdjustmentsPlanResponseDtoStateEnum>
  get serializer => _$financeAdjustmentsPlanResponseDtoStateEnumSerializer;

  const FinanceAdjustmentsPlanResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<FinanceAdjustmentsPlanResponseDtoStateEnum> get values =>
      _$financeAdjustmentsPlanResponseDtoStateEnumValues;
  static FinanceAdjustmentsPlanResponseDtoStateEnum valueOf(String name) =>
      _$financeAdjustmentsPlanResponseDtoStateEnumValueOf(name);
}
