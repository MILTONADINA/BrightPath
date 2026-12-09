//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_hours_dto.g.dart';

/// TvetCompetencyHoursDto
///
/// Properties:
/// * [componentKey]
/// * [required_]
/// * [unit]
/// * [sourceRuleVersionId]
@BuiltValue()
abstract class TvetCompetencyHoursDto
    implements Built<TvetCompetencyHoursDto, TvetCompetencyHoursDtoBuilder> {
  @BuiltValueField(wireName: r'component_key')
  String get componentKey;

  @BuiltValueField(wireName: r'required')
  num get required_;

  @BuiltValueField(wireName: r'unit')
  TvetCompetencyHoursDtoUnitEnum get unit;
  // enum unitEnum {  hours,  minutes,  days,  weeks,  };

  @BuiltValueField(wireName: r'source_rule_version_id')
  String get sourceRuleVersionId;

  TvetCompetencyHoursDto._();

  factory TvetCompetencyHoursDto([
    void updates(TvetCompetencyHoursDtoBuilder b),
  ]) = _$TvetCompetencyHoursDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyHoursDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyHoursDto> get serializer =>
      _$TvetCompetencyHoursDtoSerializer();
}

class _$TvetCompetencyHoursDtoSerializer
    implements PrimitiveSerializer<TvetCompetencyHoursDto> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyHoursDto,
    _$TvetCompetencyHoursDto,
  ];

  @override
  final String wireName = r'TvetCompetencyHoursDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyHoursDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'component_key';
    yield serializers.serialize(
      object.componentKey,
      specifiedType: const FullType(String),
    );
    yield r'required';
    yield serializers.serialize(
      object.required_,
      specifiedType: const FullType(num),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(TvetCompetencyHoursDtoUnitEnum),
    );
    yield r'source_rule_version_id';
    yield serializers.serialize(
      object.sourceRuleVersionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyHoursDto object, {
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
    required TvetCompetencyHoursDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'component_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.componentKey = valueDes;
          break;
        case r'required':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.required_ = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetCompetencyHoursDtoUnitEnum,
                    ),
                  )
                  as TvetCompetencyHoursDtoUnitEnum;
          result.unit = valueDes;
          break;
        case r'source_rule_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceRuleVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyHoursDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyHoursDtoBuilder();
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

class TvetCompetencyHoursDtoUnitEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'hours')
  static const TvetCompetencyHoursDtoUnitEnum hours =
      _$tvetCompetencyHoursDtoUnitEnum_hours;
  @BuiltValueEnumConst(wireName: r'minutes')
  static const TvetCompetencyHoursDtoUnitEnum minutes =
      _$tvetCompetencyHoursDtoUnitEnum_minutes;
  @BuiltValueEnumConst(wireName: r'days')
  static const TvetCompetencyHoursDtoUnitEnum days =
      _$tvetCompetencyHoursDtoUnitEnum_days;
  @BuiltValueEnumConst(wireName: r'weeks')
  static const TvetCompetencyHoursDtoUnitEnum weeks =
      _$tvetCompetencyHoursDtoUnitEnum_weeks;

  static Serializer<TvetCompetencyHoursDtoUnitEnum> get serializer =>
      _$tvetCompetencyHoursDtoUnitEnumSerializer;

  const TvetCompetencyHoursDtoUnitEnum._(String name) : super(name);

  static BuiltSet<TvetCompetencyHoursDtoUnitEnum> get values =>
      _$tvetCompetencyHoursDtoUnitEnumValues;
  static TvetCompetencyHoursDtoUnitEnum valueOf(String name) =>
      _$tvetCompetencyHoursDtoUnitEnumValueOf(name);
}
