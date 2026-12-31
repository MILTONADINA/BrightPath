//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_create_fee_structure_dto.g.dart';

/// FinanceCreateFeeStructureDto
///
/// Properties:
/// * [organizationId] - Organization UUID. Required for ambiguous multi-school ADMIN scope; omit only for a tenant-wide fee.
/// * [name] - Fee structure name
/// * [category] - Fee category
/// * [amount] - Exact decimal fee amount
/// * [billingFrequency] - Billing frequency (e.g. termly, monthly, annual)
/// * [isMandatory] - Whether the fee is mandatory for the scoped students
/// * [isActive] - Whether the fee structure is active and can be assigned to students
/// * [academicYearId] - Academic year UUID
/// * [gradeLevelId] - Grade level UUID to scope the fee
/// * [replacesFeeStructureId] - Records, once, the fee structure this one replaces (FR-019.a), so it is not billed again
@BuiltValue()
abstract class FinanceCreateFeeStructureDto
    implements
        Built<FinanceCreateFeeStructureDto,
            FinanceCreateFeeStructureDtoBuilder> {
  /// Organization UUID. Required for ambiguous multi-school ADMIN scope; omit only for a tenant-wide fee.
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Fee structure name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Fee category
  @BuiltValueField(wireName: r'category')
  String get category;

  /// Exact decimal fee amount
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Billing frequency (e.g. termly, monthly, annual)
  @BuiltValueField(wireName: r'billing_frequency')
  String get billingFrequency;

  /// Whether the fee is mandatory for the scoped students
  @BuiltValueField(wireName: r'is_mandatory')
  bool? get isMandatory;

  /// Whether the fee structure is active and can be assigned to students
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Academic year UUID
  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  /// Grade level UUID to scope the fee
  @BuiltValueField(wireName: r'grade_level_id')
  String? get gradeLevelId;

  /// Records, once, the fee structure this one replaces (FR-019.a), so it is not billed again
  @BuiltValueField(wireName: r'replaces_fee_structure_id')
  String? get replacesFeeStructureId;

  FinanceCreateFeeStructureDto._();

  factory FinanceCreateFeeStructureDto(
          [void updates(FinanceCreateFeeStructureDtoBuilder b)]) =
      _$FinanceCreateFeeStructureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceCreateFeeStructureDtoBuilder b) => b
    ..isMandatory = true
    ..isActive = true;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceCreateFeeStructureDto> get serializer =>
      _$FinanceCreateFeeStructureDtoSerializer();
}

class _$FinanceCreateFeeStructureDtoSerializer
    implements PrimitiveSerializer<FinanceCreateFeeStructureDto> {
  @override
  final Iterable<Type> types = const [
    FinanceCreateFeeStructureDto,
    _$FinanceCreateFeeStructureDto
  ];

  @override
  final String wireName = r'FinanceCreateFeeStructureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceCreateFeeStructureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'billing_frequency';
    yield serializers.serialize(
      object.billingFrequency,
      specifiedType: const FullType(String),
    );
    if (object.isMandatory != null) {
      yield r'is_mandatory';
      yield serializers.serialize(
        object.isMandatory,
        specifiedType: const FullType(bool),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    if (object.gradeLevelId != null) {
      yield r'grade_level_id';
      yield serializers.serialize(
        object.gradeLevelId,
        specifiedType: const FullType(String),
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
    FinanceCreateFeeStructureDto object, {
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
    required FinanceCreateFeeStructureDtoBuilder result,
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
        case r'is_active':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isActive = valueDes;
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
  FinanceCreateFeeStructureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceCreateFeeStructureDtoBuilder();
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
