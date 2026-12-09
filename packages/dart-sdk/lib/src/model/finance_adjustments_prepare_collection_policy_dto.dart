//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_prepare_collection_policy_dto.g.dart';

/// FinanceAdjustmentsPrepareCollectionPolicyDto
///
/// Properties:
/// * [intentId]
/// * [actionKind]
/// * [basisRef]
/// * [noticeRef]
/// * [hardshipRef]
/// * [disputeRef]
/// * [costRef]
@BuiltValue()
abstract class FinanceAdjustmentsPrepareCollectionPolicyDto
    implements
        Built<
          FinanceAdjustmentsPrepareCollectionPolicyDto,
          FinanceAdjustmentsPrepareCollectionPolicyDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'action_kind')
  FinanceAdjustmentsPrepareCollectionPolicyDtoActionKindEnum get actionKind;
  // enum actionKindEnum {  reminder,  penalty,  collection,  write_off,  automatic_allocation,  };

  @BuiltValueField(wireName: r'basis_ref')
  String get basisRef;

  @BuiltValueField(wireName: r'notice_ref')
  String get noticeRef;

  @BuiltValueField(wireName: r'hardship_ref')
  String get hardshipRef;

  @BuiltValueField(wireName: r'dispute_ref')
  String get disputeRef;

  @BuiltValueField(wireName: r'cost_ref')
  String get costRef;

  FinanceAdjustmentsPrepareCollectionPolicyDto._();

  factory FinanceAdjustmentsPrepareCollectionPolicyDto([
    void updates(FinanceAdjustmentsPrepareCollectionPolicyDtoBuilder b),
  ]) = _$FinanceAdjustmentsPrepareCollectionPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    FinanceAdjustmentsPrepareCollectionPolicyDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsPrepareCollectionPolicyDto>
  get serializer => _$FinanceAdjustmentsPrepareCollectionPolicyDtoSerializer();
}

class _$FinanceAdjustmentsPrepareCollectionPolicyDtoSerializer
    implements
        PrimitiveSerializer<FinanceAdjustmentsPrepareCollectionPolicyDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsPrepareCollectionPolicyDto,
    _$FinanceAdjustmentsPrepareCollectionPolicyDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsPrepareCollectionPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsPrepareCollectionPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'action_kind';
    yield serializers.serialize(
      object.actionKind,
      specifiedType: const FullType(
        FinanceAdjustmentsPrepareCollectionPolicyDtoActionKindEnum,
      ),
    );
    yield r'basis_ref';
    yield serializers.serialize(
      object.basisRef,
      specifiedType: const FullType(String),
    );
    yield r'notice_ref';
    yield serializers.serialize(
      object.noticeRef,
      specifiedType: const FullType(String),
    );
    yield r'hardship_ref';
    yield serializers.serialize(
      object.hardshipRef,
      specifiedType: const FullType(String),
    );
    yield r'dispute_ref';
    yield serializers.serialize(
      object.disputeRef,
      specifiedType: const FullType(String),
    );
    yield r'cost_ref';
    yield serializers.serialize(
      object.costRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsPrepareCollectionPolicyDto object, {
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
    required FinanceAdjustmentsPrepareCollectionPolicyDtoBuilder result,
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
        case r'action_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsPrepareCollectionPolicyDtoActionKindEnum,
                    ),
                  )
                  as FinanceAdjustmentsPrepareCollectionPolicyDtoActionKindEnum;
          result.actionKind = valueDes;
          break;
        case r'basis_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.basisRef = valueDes;
          break;
        case r'notice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeRef = valueDes;
          break;
        case r'hardship_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hardshipRef = valueDes;
          break;
        case r'dispute_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disputeRef = valueDes;
          break;
        case r'cost_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.costRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsPrepareCollectionPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsPrepareCollectionPolicyDtoBuilder();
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

class FinanceAdjustmentsPrepareCollectionPolicyDtoActionKindEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reminder')
  static const FinanceAdjustmentsPrepareCollectionPolicyDtoActionKindEnum
  reminder =
      _$financeAdjustmentsPrepareCollectionPolicyDtoActionKindEnum_reminder;
  @BuiltValueEnumConst(wireName: r'penalty')
  static const FinanceAdjustmentsPrepareCollectionPolicyDtoActionKindEnum
  penalty =
      _$financeAdjustmentsPrepareCollectionPolicyDtoActionKindEnum_penalty;
  @BuiltValueEnumConst(wireName: r'collection')
  static const FinanceAdjustmentsPrepareCollectionPolicyDtoActionKindEnum
  collection =
      _$financeAdjustmentsPrepareCollectionPolicyDtoActionKindEnum_collection;
  @BuiltValueEnumConst(wireName: r'write_off')
  static const FinanceAdjustmentsPrepareCollectionPolicyDtoActionKindEnum
  writeOff =
      _$financeAdjustmentsPrepareCollectionPolicyDtoActionKindEnum_writeOff;
  @BuiltValueEnumConst(wireName: r'automatic_allocation')
  static const FinanceAdjustmentsPrepareCollectionPolicyDtoActionKindEnum
  automaticAllocation =
      _$financeAdjustmentsPrepareCollectionPolicyDtoActionKindEnum_automaticAllocation;

  static Serializer<FinanceAdjustmentsPrepareCollectionPolicyDtoActionKindEnum>
  get serializer =>
      _$financeAdjustmentsPrepareCollectionPolicyDtoActionKindEnumSerializer;

  const FinanceAdjustmentsPrepareCollectionPolicyDtoActionKindEnum._(
    String name,
  ) : super(name);

  static BuiltSet<FinanceAdjustmentsPrepareCollectionPolicyDtoActionKindEnum>
  get values =>
      _$financeAdjustmentsPrepareCollectionPolicyDtoActionKindEnumValues;
  static FinanceAdjustmentsPrepareCollectionPolicyDtoActionKindEnum valueOf(
    String name,
  ) =>
      _$financeAdjustmentsPrepareCollectionPolicyDtoActionKindEnumValueOf(name);
}
