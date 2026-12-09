//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_approval_policy_response_dto.g.dart';

/// FinanceAdjustmentsApprovalPolicyResponseDto
///
/// Properties:
/// * [id]
/// * [currency]
/// * [version]
/// * [singleApproverLimitMinor]
/// * [aggregationWindowDays]
/// * [effectiveFrom]
/// * [state]
/// * [replayed]
@BuiltValue()
abstract class FinanceAdjustmentsApprovalPolicyResponseDto
    implements
        Built<
          FinanceAdjustmentsApprovalPolicyResponseDto,
          FinanceAdjustmentsApprovalPolicyResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'single_approver_limit_minor')
  String get singleApproverLimitMinor;

  @BuiltValueField(wireName: r'aggregation_window_days')
  num get aggregationWindowDays;

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'state')
  FinanceAdjustmentsApprovalPolicyResponseDtoStateEnum get state;
  // enum stateEnum {  pending_approval,  approved,  };

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  FinanceAdjustmentsApprovalPolicyResponseDto._();

  factory FinanceAdjustmentsApprovalPolicyResponseDto([
    void updates(FinanceAdjustmentsApprovalPolicyResponseDtoBuilder b),
  ]) = _$FinanceAdjustmentsApprovalPolicyResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsApprovalPolicyResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsApprovalPolicyResponseDto>
  get serializer => _$FinanceAdjustmentsApprovalPolicyResponseDtoSerializer();
}

class _$FinanceAdjustmentsApprovalPolicyResponseDtoSerializer
    implements
        PrimitiveSerializer<FinanceAdjustmentsApprovalPolicyResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsApprovalPolicyResponseDto,
    _$FinanceAdjustmentsApprovalPolicyResponseDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsApprovalPolicyResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsApprovalPolicyResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'single_approver_limit_minor';
    yield serializers.serialize(
      object.singleApproverLimitMinor,
      specifiedType: const FullType(String),
    );
    yield r'aggregation_window_days';
    yield serializers.serialize(
      object.aggregationWindowDays,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        FinanceAdjustmentsApprovalPolicyResponseDtoStateEnum,
      ),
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
    FinanceAdjustmentsApprovalPolicyResponseDto object, {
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
    required FinanceAdjustmentsApprovalPolicyResponseDtoBuilder result,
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
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'single_approver_limit_minor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.singleApproverLimitMinor = valueDes;
          break;
        case r'aggregation_window_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.aggregationWindowDays = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsApprovalPolicyResponseDtoStateEnum,
                    ),
                  )
                  as FinanceAdjustmentsApprovalPolicyResponseDtoStateEnum;
          result.state = valueDes;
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
  FinanceAdjustmentsApprovalPolicyResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsApprovalPolicyResponseDtoBuilder();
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

class FinanceAdjustmentsApprovalPolicyResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending_approval')
  static const FinanceAdjustmentsApprovalPolicyResponseDtoStateEnum
  pendingApproval =
      _$financeAdjustmentsApprovalPolicyResponseDtoStateEnum_pendingApproval;
  @BuiltValueEnumConst(wireName: r'approved')
  static const FinanceAdjustmentsApprovalPolicyResponseDtoStateEnum approved =
      _$financeAdjustmentsApprovalPolicyResponseDtoStateEnum_approved;

  static Serializer<FinanceAdjustmentsApprovalPolicyResponseDtoStateEnum>
  get serializer =>
      _$financeAdjustmentsApprovalPolicyResponseDtoStateEnumSerializer;

  const FinanceAdjustmentsApprovalPolicyResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsApprovalPolicyResponseDtoStateEnum>
  get values => _$financeAdjustmentsApprovalPolicyResponseDtoStateEnumValues;
  static FinanceAdjustmentsApprovalPolicyResponseDtoStateEnum valueOf(
    String name,
  ) => _$financeAdjustmentsApprovalPolicyResponseDtoStateEnumValueOf(name);
}
