//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_fee_structure_dto.g.dart';

/// UpdateFeeStructureDto
///
/// Properties:
/// * [name]
/// * [academicYearId]
/// * [gradeLevelId]
/// * [amount]
/// * [feeType]
/// * [category]
/// * [billingFrequency]
/// * [isMandatory]
/// * [isActive]
@BuiltValue()
abstract class UpdateFeeStructureDto
    implements Built<UpdateFeeStructureDto, UpdateFeeStructureDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'academic_year_id')
  String? get academicYearId;

  @BuiltValueField(wireName: r'grade_level_id')
  String? get gradeLevelId;

  @BuiltValueField(wireName: r'amount')
  String? get amount;

  @BuiltValueField(wireName: r'fee_type')
  String? get feeType;

  @BuiltValueField(wireName: r'category')
  String? get category;

  @BuiltValueField(wireName: r'billing_frequency')
  String? get billingFrequency;

  @BuiltValueField(wireName: r'is_mandatory')
  bool? get isMandatory;

  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  UpdateFeeStructureDto._();

  factory UpdateFeeStructureDto([
    void updates(UpdateFeeStructureDtoBuilder b),
  ]) = _$UpdateFeeStructureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateFeeStructureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateFeeStructureDto> get serializer =>
      _$UpdateFeeStructureDtoSerializer();
}

class _$UpdateFeeStructureDtoSerializer
    implements PrimitiveSerializer<UpdateFeeStructureDto> {
  @override
  final Iterable<Type> types = const [
    UpdateFeeStructureDto,
    _$UpdateFeeStructureDto,
  ];

  @override
  final String wireName = r'UpdateFeeStructureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateFeeStructureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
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
    if (object.amount != null) {
      yield r'amount';
      yield serializers.serialize(
        object.amount,
        specifiedType: const FullType(String),
      );
    }
    if (object.feeType != null) {
      yield r'fee_type';
      yield serializers.serialize(
        object.feeType,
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
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateFeeStructureDto object, {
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
    required UpdateFeeStructureDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'grade_level_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gradeLevelId = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'fee_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.feeType = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        case r'billing_frequency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.billingFrequency = valueDes;
          break;
        case r'is_mandatory':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isMandatory = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateFeeStructureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateFeeStructureDtoBuilder();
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
