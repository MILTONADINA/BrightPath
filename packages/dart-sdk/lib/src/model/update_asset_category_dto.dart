//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_asset_category_dto.g.dart';

/// UpdateAssetCategoryDto
///
/// Properties:
/// * [categoryName] - Category name
/// * [description] - Category description
/// * [assetClassCode] - Asset class (closed vocabulary)
/// * [measureUnit] - Unit of measure
/// * [valuationCurrency] - ISO-4217 valuation currency
/// * [maintenanceRule] - Maintenance / inspection rule
/// * [dataClass] - Data classification of the category
/// * [effectiveFrom] - Effective window start (date)
/// * [effectiveTo] - Effective window end (exclusive date)
@BuiltValue()
abstract class UpdateAssetCategoryDto
    implements Built<UpdateAssetCategoryDto, UpdateAssetCategoryDtoBuilder> {
  /// Category name
  @BuiltValueField(wireName: r'category_name')
  String? get categoryName;

  /// Category description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Asset class (closed vocabulary)
  @BuiltValueField(wireName: r'asset_class_code')
  UpdateAssetCategoryDtoAssetClassCodeEnum? get assetClassCode;
  // enum assetClassCodeEnum {  ORDINARY_FURNITURE,  MEDICAL,  LABORATORY,  FOOD,  HAZARDOUS,  };

  /// Unit of measure
  @BuiltValueField(wireName: r'measure_unit')
  String? get measureUnit;

  /// ISO-4217 valuation currency
  @BuiltValueField(wireName: r'valuation_currency')
  String? get valuationCurrency;

  /// Maintenance / inspection rule
  @BuiltValueField(wireName: r'maintenance_rule')
  String? get maintenanceRule;

  /// Data classification of the category
  @BuiltValueField(wireName: r'data_class')
  String? get dataClass;

  /// Effective window start (date)
  @BuiltValueField(wireName: r'effective_from')
  String? get effectiveFrom;

  /// Effective window end (exclusive date)
  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  UpdateAssetCategoryDto._();

  factory UpdateAssetCategoryDto([
    void updates(UpdateAssetCategoryDtoBuilder b),
  ]) = _$UpdateAssetCategoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateAssetCategoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateAssetCategoryDto> get serializer =>
      _$UpdateAssetCategoryDtoSerializer();
}

class _$UpdateAssetCategoryDtoSerializer
    implements PrimitiveSerializer<UpdateAssetCategoryDto> {
  @override
  final Iterable<Type> types = const [
    UpdateAssetCategoryDto,
    _$UpdateAssetCategoryDto,
  ];

  @override
  final String wireName = r'UpdateAssetCategoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateAssetCategoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.categoryName != null) {
      yield r'category_name';
      yield serializers.serialize(
        object.categoryName,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.assetClassCode != null) {
      yield r'asset_class_code';
      yield serializers.serialize(
        object.assetClassCode,
        specifiedType: const FullType(UpdateAssetCategoryDtoAssetClassCodeEnum),
      );
    }
    if (object.measureUnit != null) {
      yield r'measure_unit';
      yield serializers.serialize(
        object.measureUnit,
        specifiedType: const FullType(String),
      );
    }
    if (object.valuationCurrency != null) {
      yield r'valuation_currency';
      yield serializers.serialize(
        object.valuationCurrency,
        specifiedType: const FullType(String),
      );
    }
    if (object.maintenanceRule != null) {
      yield r'maintenance_rule';
      yield serializers.serialize(
        object.maintenanceRule,
        specifiedType: const FullType(String),
      );
    }
    if (object.dataClass != null) {
      yield r'data_class';
      yield serializers.serialize(
        object.dataClass,
        specifiedType: const FullType(String),
      );
    }
    if (object.effectiveFrom != null) {
      yield r'effective_from';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(String),
      );
    }
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateAssetCategoryDto object, {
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
    required UpdateAssetCategoryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'category_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.categoryName = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'asset_class_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateAssetCategoryDtoAssetClassCodeEnum,
                    ),
                  )
                  as UpdateAssetCategoryDtoAssetClassCodeEnum;
          result.assetClassCode = valueDes;
          break;
        case r'measure_unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.measureUnit = valueDes;
          break;
        case r'valuation_currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.valuationCurrency = valueDes;
          break;
        case r'maintenance_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.maintenanceRule = valueDes;
          break;
        case r'data_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dataClass = valueDes;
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
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateAssetCategoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateAssetCategoryDtoBuilder();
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

class UpdateAssetCategoryDtoAssetClassCodeEnum extends EnumClass {
  /// Asset class (closed vocabulary)
  @BuiltValueEnumConst(wireName: r'ORDINARY_FURNITURE')
  static const UpdateAssetCategoryDtoAssetClassCodeEnum ORDINARY_FURNITURE =
      _$updateAssetCategoryDtoAssetClassCodeEnum_ORDINARY_FURNITURE;

  /// Asset class (closed vocabulary)
  @BuiltValueEnumConst(wireName: r'MEDICAL')
  static const UpdateAssetCategoryDtoAssetClassCodeEnum MEDICAL =
      _$updateAssetCategoryDtoAssetClassCodeEnum_MEDICAL;

  /// Asset class (closed vocabulary)
  @BuiltValueEnumConst(wireName: r'LABORATORY')
  static const UpdateAssetCategoryDtoAssetClassCodeEnum LABORATORY =
      _$updateAssetCategoryDtoAssetClassCodeEnum_LABORATORY;

  /// Asset class (closed vocabulary)
  @BuiltValueEnumConst(wireName: r'FOOD')
  static const UpdateAssetCategoryDtoAssetClassCodeEnum FOOD =
      _$updateAssetCategoryDtoAssetClassCodeEnum_FOOD;

  /// Asset class (closed vocabulary)
  @BuiltValueEnumConst(wireName: r'HAZARDOUS')
  static const UpdateAssetCategoryDtoAssetClassCodeEnum HAZARDOUS =
      _$updateAssetCategoryDtoAssetClassCodeEnum_HAZARDOUS;

  static Serializer<UpdateAssetCategoryDtoAssetClassCodeEnum> get serializer =>
      _$updateAssetCategoryDtoAssetClassCodeEnumSerializer;

  const UpdateAssetCategoryDtoAssetClassCodeEnum._(String name) : super(name);

  static BuiltSet<UpdateAssetCategoryDtoAssetClassCodeEnum> get values =>
      _$updateAssetCategoryDtoAssetClassCodeEnumValues;
  static UpdateAssetCategoryDtoAssetClassCodeEnum valueOf(String name) =>
      _$updateAssetCategoryDtoAssetClassCodeEnumValueOf(name);
}
