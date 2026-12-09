//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_duration_view.g.dart';

/// TvetCompetencyDurationView
///
/// Properties:
/// * [componentKey]
/// * [required_]
/// * [unit]
/// * [sourceRuleVersionId]
@BuiltValue()
abstract class TvetCompetencyDurationView
    implements
        Built<TvetCompetencyDurationView, TvetCompetencyDurationViewBuilder> {
  @BuiltValueField(wireName: r'componentKey')
  String get componentKey;

  @BuiltValueField(wireName: r'required')
  num get required_;

  @BuiltValueField(wireName: r'unit')
  TvetCompetencyDurationViewUnitEnum get unit;
  // enum unitEnum {  hours,  minutes,  days,  weeks,  };

  @BuiltValueField(wireName: r'sourceRuleVersionId')
  String get sourceRuleVersionId;

  TvetCompetencyDurationView._();

  factory TvetCompetencyDurationView([
    void updates(TvetCompetencyDurationViewBuilder b),
  ]) = _$TvetCompetencyDurationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyDurationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyDurationView> get serializer =>
      _$TvetCompetencyDurationViewSerializer();
}

class _$TvetCompetencyDurationViewSerializer
    implements PrimitiveSerializer<TvetCompetencyDurationView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyDurationView,
    _$TvetCompetencyDurationView,
  ];

  @override
  final String wireName = r'TvetCompetencyDurationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyDurationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'componentKey';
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
      specifiedType: const FullType(TvetCompetencyDurationViewUnitEnum),
    );
    yield r'sourceRuleVersionId';
    yield serializers.serialize(
      object.sourceRuleVersionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyDurationView object, {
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
    required TvetCompetencyDurationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'componentKey':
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
                      TvetCompetencyDurationViewUnitEnum,
                    ),
                  )
                  as TvetCompetencyDurationViewUnitEnum;
          result.unit = valueDes;
          break;
        case r'sourceRuleVersionId':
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
  TvetCompetencyDurationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyDurationViewBuilder();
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

class TvetCompetencyDurationViewUnitEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'hours')
  static const TvetCompetencyDurationViewUnitEnum hours =
      _$tvetCompetencyDurationViewUnitEnum_hours;
  @BuiltValueEnumConst(wireName: r'minutes')
  static const TvetCompetencyDurationViewUnitEnum minutes =
      _$tvetCompetencyDurationViewUnitEnum_minutes;
  @BuiltValueEnumConst(wireName: r'days')
  static const TvetCompetencyDurationViewUnitEnum days =
      _$tvetCompetencyDurationViewUnitEnum_days;
  @BuiltValueEnumConst(wireName: r'weeks')
  static const TvetCompetencyDurationViewUnitEnum weeks =
      _$tvetCompetencyDurationViewUnitEnum_weeks;

  static Serializer<TvetCompetencyDurationViewUnitEnum> get serializer =>
      _$tvetCompetencyDurationViewUnitEnumSerializer;

  const TvetCompetencyDurationViewUnitEnum._(String name) : super(name);

  static BuiltSet<TvetCompetencyDurationViewUnitEnum> get values =>
      _$tvetCompetencyDurationViewUnitEnumValues;
  static TvetCompetencyDurationViewUnitEnum valueOf(String name) =>
      _$tvetCompetencyDurationViewUnitEnumValueOf(name);
}
