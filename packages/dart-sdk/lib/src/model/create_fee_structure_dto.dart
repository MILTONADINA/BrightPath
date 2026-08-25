//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_fee_structure_dto.g.dart';

/// CreateFeeStructureDto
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
@BuiltValue()
abstract class CreateFeeStructureDto
    implements Built<CreateFeeStructureDto, CreateFeeStructureDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'grade_level_id')
  String? get gradeLevelId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'fee_type')
  String? get feeType;

  @BuiltValueField(wireName: r'category')
  String get category;

  @BuiltValueField(wireName: r'billing_frequency')
  String? get billingFrequency;

  @BuiltValueField(wireName: r'is_mandatory')
  bool? get isMandatory;

  CreateFeeStructureDto._();

  factory CreateFeeStructureDto([
    void updates(CreateFeeStructureDtoBuilder b),
  ]) = _$CreateFeeStructureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateFeeStructureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateFeeStructureDto> get serializer =>
      _$CreateFeeStructureDtoSerializer();
}

class _$CreateFeeStructureDtoSerializer
    implements PrimitiveSerializer<CreateFeeStructureDto> {
  @override
  final Iterable<Type> types = const [
    CreateFeeStructureDto,
    _$CreateFeeStructureDto,
  ];

  @override
  final String wireName = r'CreateFeeStructureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateFeeStructureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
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
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    if (object.feeType != null) {
      yield r'fee_type';
      yield serializers.serialize(
        object.feeType,
        specifiedType: const FullType(String),
      );
    }
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(String),
    );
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
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateFeeStructureDto object, {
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
    required CreateFeeStructureDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateFeeStructureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateFeeStructureDtoBuilder();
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
