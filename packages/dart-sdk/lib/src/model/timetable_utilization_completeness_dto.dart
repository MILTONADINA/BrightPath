//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_utilization_completeness_dto.g.dart';

/// TimetableUtilizationCompletenessDto
///
/// Properties:
/// * [complete]
/// * [reasons]
@BuiltValue()
abstract class TimetableUtilizationCompletenessDto
    implements
        Built<
          TimetableUtilizationCompletenessDto,
          TimetableUtilizationCompletenessDtoBuilder
        > {
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  @BuiltValueField(wireName: r'reasons')
  BuiltList<TimetableUtilizationCompletenessDtoReasonsEnum> get reasons;
  // enum reasonsEnum {  no_published_version,  policy_missing,  stale_policy_source,  interval_outside_period,  withdrawal_scheduled,  };

  TimetableUtilizationCompletenessDto._();

  factory TimetableUtilizationCompletenessDto([
    void updates(TimetableUtilizationCompletenessDtoBuilder b),
  ]) = _$TimetableUtilizationCompletenessDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableUtilizationCompletenessDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableUtilizationCompletenessDto> get serializer =>
      _$TimetableUtilizationCompletenessDtoSerializer();
}

class _$TimetableUtilizationCompletenessDtoSerializer
    implements PrimitiveSerializer<TimetableUtilizationCompletenessDto> {
  @override
  final Iterable<Type> types = const [
    TimetableUtilizationCompletenessDto,
    _$TimetableUtilizationCompletenessDto,
  ];

  @override
  final String wireName = r'TimetableUtilizationCompletenessDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableUtilizationCompletenessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [
        FullType(TimetableUtilizationCompletenessDtoReasonsEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableUtilizationCompletenessDto object, {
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
    required TimetableUtilizationCompletenessDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TimetableUtilizationCompletenessDtoReasonsEnum),
                    ]),
                  )
                  as BuiltList<TimetableUtilizationCompletenessDtoReasonsEnum>;
          result.reasons.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableUtilizationCompletenessDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableUtilizationCompletenessDtoBuilder();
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

class TimetableUtilizationCompletenessDtoReasonsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'no_published_version')
  static const TimetableUtilizationCompletenessDtoReasonsEnum
  noPublishedVersion =
      _$timetableUtilizationCompletenessDtoReasonsEnum_noPublishedVersion;
  @BuiltValueEnumConst(wireName: r'policy_missing')
  static const TimetableUtilizationCompletenessDtoReasonsEnum policyMissing =
      _$timetableUtilizationCompletenessDtoReasonsEnum_policyMissing;
  @BuiltValueEnumConst(wireName: r'stale_policy_source')
  static const TimetableUtilizationCompletenessDtoReasonsEnum
  stalePolicySource =
      _$timetableUtilizationCompletenessDtoReasonsEnum_stalePolicySource;
  @BuiltValueEnumConst(wireName: r'interval_outside_period')
  static const TimetableUtilizationCompletenessDtoReasonsEnum
  intervalOutsidePeriod =
      _$timetableUtilizationCompletenessDtoReasonsEnum_intervalOutsidePeriod;
  @BuiltValueEnumConst(wireName: r'withdrawal_scheduled')
  static const TimetableUtilizationCompletenessDtoReasonsEnum
  withdrawalScheduled =
      _$timetableUtilizationCompletenessDtoReasonsEnum_withdrawalScheduled;

  static Serializer<TimetableUtilizationCompletenessDtoReasonsEnum>
  get serializer => _$timetableUtilizationCompletenessDtoReasonsEnumSerializer;

  const TimetableUtilizationCompletenessDtoReasonsEnum._(String name)
    : super(name);

  static BuiltSet<TimetableUtilizationCompletenessDtoReasonsEnum> get values =>
      _$timetableUtilizationCompletenessDtoReasonsEnumValues;
  static TimetableUtilizationCompletenessDtoReasonsEnum valueOf(String name) =>
      _$timetableUtilizationCompletenessDtoReasonsEnumValueOf(name);
}
