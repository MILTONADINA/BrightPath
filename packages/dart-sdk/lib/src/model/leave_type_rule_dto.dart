//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'leave_type_rule_dto.g.dart';

/// LeaveTypeRuleDto
///
/// Properties:
/// * [code] - Leave type code supplied by the employer
/// * [label]
/// * [halfDaysAllowed]
/// * [evidenceCategory]
/// * [payEffect]
/// * [noticeDays] - Days of notice required
/// * [annualAccrualDays] - Annual accrual, e.g. \"21.00\"; accrual is posted, not automatic
@BuiltValue()
abstract class LeaveTypeRuleDto
    implements Built<LeaveTypeRuleDto, LeaveTypeRuleDtoBuilder> {
  /// Leave type code supplied by the employer
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'half_days_allowed')
  bool get halfDaysAllowed;

  @BuiltValueField(wireName: r'evidence_category')
  LeaveTypeRuleDtoEvidenceCategoryEnum? get evidenceCategory;
  // enum evidenceCategoryEnum {  HEALTH,  PREGNANCY,  DISABILITY,  FAMILY,  BEREAVEMENT,  OTHER,  };

  @BuiltValueField(wireName: r'pay_effect')
  LeaveTypeRuleDtoPayEffectEnum? get payEffect;
  // enum payEffectEnum {  PAID,  UNPAID,  PARTIAL,  };

  /// Days of notice required
  @BuiltValueField(wireName: r'notice_days')
  num? get noticeDays;

  /// Annual accrual, e.g. \"21.00\"; accrual is posted, not automatic
  @BuiltValueField(wireName: r'annual_accrual_days')
  String? get annualAccrualDays;

  LeaveTypeRuleDto._();

  factory LeaveTypeRuleDto([void updates(LeaveTypeRuleDtoBuilder b)]) =
      _$LeaveTypeRuleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LeaveTypeRuleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LeaveTypeRuleDto> get serializer =>
      _$LeaveTypeRuleDtoSerializer();
}

class _$LeaveTypeRuleDtoSerializer
    implements PrimitiveSerializer<LeaveTypeRuleDto> {
  @override
  final Iterable<Type> types = const [LeaveTypeRuleDto, _$LeaveTypeRuleDto];

  @override
  final String wireName = r'LeaveTypeRuleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LeaveTypeRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'half_days_allowed';
    yield serializers.serialize(
      object.halfDaysAllowed,
      specifiedType: const FullType(bool),
    );
    if (object.evidenceCategory != null) {
      yield r'evidence_category';
      yield serializers.serialize(
        object.evidenceCategory,
        specifiedType: const FullType(LeaveTypeRuleDtoEvidenceCategoryEnum),
      );
    }
    if (object.payEffect != null) {
      yield r'pay_effect';
      yield serializers.serialize(
        object.payEffect,
        specifiedType: const FullType(LeaveTypeRuleDtoPayEffectEnum),
      );
    }
    if (object.noticeDays != null) {
      yield r'notice_days';
      yield serializers.serialize(
        object.noticeDays,
        specifiedType: const FullType(num),
      );
    }
    if (object.annualAccrualDays != null) {
      yield r'annual_accrual_days';
      yield serializers.serialize(
        object.annualAccrualDays,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LeaveTypeRuleDto object, {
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
    required LeaveTypeRuleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'label':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.label = valueDes;
          break;
        case r'half_days_allowed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.halfDaysAllowed = valueDes;
          break;
        case r'evidence_category':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LeaveTypeRuleDtoEvidenceCategoryEnum),
          ) as LeaveTypeRuleDtoEvidenceCategoryEnum;
          result.evidenceCategory = valueDes;
          break;
        case r'pay_effect':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LeaveTypeRuleDtoPayEffectEnum),
          ) as LeaveTypeRuleDtoPayEffectEnum;
          result.payEffect = valueDes;
          break;
        case r'notice_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.noticeDays = valueDes;
          break;
        case r'annual_accrual_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.annualAccrualDays = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LeaveTypeRuleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LeaveTypeRuleDtoBuilder();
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

class LeaveTypeRuleDtoEvidenceCategoryEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'HEALTH')
  static const LeaveTypeRuleDtoEvidenceCategoryEnum HEALTH =
      _$leaveTypeRuleDtoEvidenceCategoryEnum_HEALTH;
  @BuiltValueEnumConst(wireName: r'PREGNANCY')
  static const LeaveTypeRuleDtoEvidenceCategoryEnum PREGNANCY =
      _$leaveTypeRuleDtoEvidenceCategoryEnum_PREGNANCY;
  @BuiltValueEnumConst(wireName: r'DISABILITY')
  static const LeaveTypeRuleDtoEvidenceCategoryEnum DISABILITY =
      _$leaveTypeRuleDtoEvidenceCategoryEnum_DISABILITY;
  @BuiltValueEnumConst(wireName: r'FAMILY')
  static const LeaveTypeRuleDtoEvidenceCategoryEnum FAMILY =
      _$leaveTypeRuleDtoEvidenceCategoryEnum_FAMILY;
  @BuiltValueEnumConst(wireName: r'BEREAVEMENT')
  static const LeaveTypeRuleDtoEvidenceCategoryEnum BEREAVEMENT =
      _$leaveTypeRuleDtoEvidenceCategoryEnum_BEREAVEMENT;
  @BuiltValueEnumConst(wireName: r'OTHER')
  static const LeaveTypeRuleDtoEvidenceCategoryEnum OTHER =
      _$leaveTypeRuleDtoEvidenceCategoryEnum_OTHER;

  static Serializer<LeaveTypeRuleDtoEvidenceCategoryEnum> get serializer =>
      _$leaveTypeRuleDtoEvidenceCategoryEnumSerializer;

  const LeaveTypeRuleDtoEvidenceCategoryEnum._(String name) : super(name);

  static BuiltSet<LeaveTypeRuleDtoEvidenceCategoryEnum> get values =>
      _$leaveTypeRuleDtoEvidenceCategoryEnumValues;
  static LeaveTypeRuleDtoEvidenceCategoryEnum valueOf(String name) =>
      _$leaveTypeRuleDtoEvidenceCategoryEnumValueOf(name);
}

class LeaveTypeRuleDtoPayEffectEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PAID')
  static const LeaveTypeRuleDtoPayEffectEnum PAID =
      _$leaveTypeRuleDtoPayEffectEnum_PAID;
  @BuiltValueEnumConst(wireName: r'UNPAID')
  static const LeaveTypeRuleDtoPayEffectEnum UNPAID =
      _$leaveTypeRuleDtoPayEffectEnum_UNPAID;
  @BuiltValueEnumConst(wireName: r'PARTIAL')
  static const LeaveTypeRuleDtoPayEffectEnum PARTIAL =
      _$leaveTypeRuleDtoPayEffectEnum_PARTIAL;

  static Serializer<LeaveTypeRuleDtoPayEffectEnum> get serializer =>
      _$leaveTypeRuleDtoPayEffectEnumSerializer;

  const LeaveTypeRuleDtoPayEffectEnum._(String name) : super(name);

  static BuiltSet<LeaveTypeRuleDtoPayEffectEnum> get values =>
      _$leaveTypeRuleDtoPayEffectEnumValues;
  static LeaveTypeRuleDtoPayEffectEnum valueOf(String name) =>
      _$leaveTypeRuleDtoPayEffectEnumValueOf(name);
}
