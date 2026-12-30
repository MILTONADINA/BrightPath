//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_update_fee_structure_dto.g.dart';

/// FinanceUpdateFeeStructureDto
///
/// Properties:
/// * [organizationId] - Organization UUID; null makes the fee tenant-wide and requires tenant-wide ADMIN authority
/// * [name] - Fee structure name
/// * [category] - Fee category
/// * [amount] - Total amount
/// * [billingFrequency] - Billing frequency
/// * [isMandatory] - Whether the fee is mandatory
/// * [academicYearId] - Academic year ID
/// * [gradeLevelId] - Grade level ID
/// * [isActive] - Whether the structure is active
/// * [replacesFeeStructureId] - Records, once, the fee structure this one replaces (FR-019.a), so it is not billed again
@BuiltValue()
abstract class FinanceUpdateFeeStructureDto
    implements
        Built<FinanceUpdateFeeStructureDto,
            FinanceUpdateFeeStructureDtoBuilder> {
  /// Organization UUID; null makes the fee tenant-wide and requires tenant-wide ADMIN authority
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Fee structure name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Fee category
  @BuiltValueField(wireName: r'category')
  String? get category;

  /// Total amount
  @BuiltValueField(wireName: r'amount')
  String? get amount;

  /// Billing frequency
  @BuiltValueField(wireName: r'billing_frequency')
  String? get billingFrequency;

  /// Whether the fee is mandatory
  @BuiltValueField(wireName: r'is_mandatory')
  bool? get isMandatory;

  /// Academic year ID
  @BuiltValueField(wireName: r'academic_year_id')
  String? get academicYearId;

  /// Grade level ID
  @BuiltValueField(wireName: r'grade_level_id')
  String? get gradeLevelId;

  /// Whether the structure is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Records, once, the fee structure this one replaces (FR-019.a), so it is not billed again
  @BuiltValueField(wireName: r'replaces_fee_structure_id')
  String? get replacesFeeStructureId;

  FinanceUpdateFeeStructureDto._();

  factory FinanceUpdateFeeStructureDto(
          [void updates(FinanceUpdateFeeStructureDtoBuilder b)]) =
      _$FinanceUpdateFeeStructureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceUpdateFeeStructureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceUpdateFeeStructureDto> get serializer =>
      _$FinanceUpdateFeeStructureDtoSerializer();
}

class _$FinanceUpdateFeeStructureDtoSerializer
    implements PrimitiveSerializer<FinanceUpdateFeeStructureDto> {
  @override
  final Iterable<Type> types = const [
    FinanceUpdateFeeStructureDto,
    _$FinanceUpdateFeeStructureDto
  ];

  @override
  final String wireName = r'FinanceUpdateFeeStructureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceUpdateFeeStructureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(String),
      );
    }
    if (object.amount != null) {
      yield r'amount';
      yield serializers.serialize(
        object.amount,
        specifiedType: const FullType(String),
      );
    }
    if (object.billingFrequency != null) {
      yield r'billing_frequency';
      yield serializers.serialize(
        object.billingFrequency,
        specifiedType: const FullType(String),
      );
    }
    if (object.isMandatory != null) {
      yield r'is_mandatory';
      yield serializers.serialize(
        object.isMandatory,
        specifiedType: const FullType(bool),
      );
    }
    if (object.academicYearId != null) {
      yield r'academic_year_id';
      yield serializers.serialize(
        object.academicYearId,
        specifiedType: const FullType(String),
      );
    }
    if (object.gradeLevelId != null) {
      yield r'grade_level_id';
      yield serializers.serialize(
        object.gradeLevelId,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
    if (object.replacesFeeStructureId != null) {
      yield r'replaces_fee_structure_id';
      yield serializers.serialize(
        object.replacesFeeStructureId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceUpdateFeeStructureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required FinanceUpdateFeeStructureDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'category':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.category = valueDes;
          break;
        case r'amount':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.amount = valueDes;
          break;
        case r'billing_frequency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.billingFrequency = valueDes;
          break;
        case r'is_mandatory':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isMandatory = valueDes;
          break;
        case r'academic_year_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.academicYearId = valueDes;
          break;
        case r'grade_level_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.gradeLevelId = valueDes;
          break;
        case r'is_active':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isActive = valueDes;
          break;
        case r'replaces_fee_structure_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.replacesFeeStructureId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceUpdateFeeStructureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceUpdateFeeStructureDtoBuilder();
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
