//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_duration_dto.g.dart';

/// InstitutionRulesDurationDto
///
/// Properties:
/// * [value] - Exact decimal string.
/// * [unit]
@BuiltValue()
abstract class InstitutionRulesDurationDto
    implements
        Built<InstitutionRulesDurationDto, InstitutionRulesDurationDtoBuilder> {
  /// Exact decimal string.
  @BuiltValueField(wireName: r'value')
  String? get value;

  @BuiltValueField(wireName: r'unit')
  InstitutionRulesDurationDtoUnitEnum? get unit;
  // enum unitEnum {  weeks,  months,  years,  terms,  semesters,  };

  InstitutionRulesDurationDto._();

  factory InstitutionRulesDurationDto([
    void updates(InstitutionRulesDurationDtoBuilder b),
  ]) = _$InstitutionRulesDurationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesDurationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesDurationDto> get serializer =>
      _$InstitutionRulesDurationDtoSerializer();
}

class _$InstitutionRulesDurationDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesDurationDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesDurationDto,
    _$InstitutionRulesDurationDto,
  ];

  @override
  final String wireName = r'InstitutionRulesDurationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesDurationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.value != null) {
      yield r'value';
      yield serializers.serialize(
        object.value,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.unit != null) {
      yield r'unit';
      yield serializers.serialize(
        object.unit,
        specifiedType: const FullType.nullable(
          InstitutionRulesDurationDtoUnitEnum,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesDurationDto object, {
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
    required InstitutionRulesDurationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.value = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      InstitutionRulesDurationDtoUnitEnum,
                    ),
                  )
                  as InstitutionRulesDurationDtoUnitEnum?;
          if (valueDes == null) continue;
          result.unit = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesDurationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesDurationDtoBuilder();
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

class InstitutionRulesDurationDtoUnitEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'weeks')
  static const InstitutionRulesDurationDtoUnitEnum weeks =
      _$institutionRulesDurationDtoUnitEnum_weeks;
  @BuiltValueEnumConst(wireName: r'months')
  static const InstitutionRulesDurationDtoUnitEnum months =
      _$institutionRulesDurationDtoUnitEnum_months;
  @BuiltValueEnumConst(wireName: r'years')
  static const InstitutionRulesDurationDtoUnitEnum years =
      _$institutionRulesDurationDtoUnitEnum_years;
  @BuiltValueEnumConst(wireName: r'terms')
  static const InstitutionRulesDurationDtoUnitEnum terms =
      _$institutionRulesDurationDtoUnitEnum_terms;
  @BuiltValueEnumConst(wireName: r'semesters')
  static const InstitutionRulesDurationDtoUnitEnum semesters =
      _$institutionRulesDurationDtoUnitEnum_semesters;

  static Serializer<InstitutionRulesDurationDtoUnitEnum> get serializer =>
      _$institutionRulesDurationDtoUnitEnumSerializer;

  const InstitutionRulesDurationDtoUnitEnum._(String name) : super(name);

  static BuiltSet<InstitutionRulesDurationDtoUnitEnum> get values =>
      _$institutionRulesDurationDtoUnitEnumValues;
  static InstitutionRulesDurationDtoUnitEnum valueOf(String name) =>
      _$institutionRulesDurationDtoUnitEnumValueOf(name);
}
