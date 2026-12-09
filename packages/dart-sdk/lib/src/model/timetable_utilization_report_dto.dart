//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/timetable_utilization_sources_dto.dart';
import 'package:brightpath_api/src/model/timetable_utilization_total_dto.dart';
import 'package:brightpath_api/src/model/timetable_utilization_completeness_dto.dart';
import 'package:brightpath_api/src/model/timetable_utilization_interval_dto.dart';
import 'package:brightpath_api/src/model/timetable_utilization_scope_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_utilization_report_dto.g.dart';

/// TimetableUtilizationReportDto
///
/// Properties:
/// * [scope]
/// * [interval]
/// * [sourceVersions]
/// * [completeness]
/// * [totals]
@BuiltValue()
abstract class TimetableUtilizationReportDto
    implements
        Built<
          TimetableUtilizationReportDto,
          TimetableUtilizationReportDtoBuilder
        > {
  @BuiltValueField(wireName: r'scope')
  TimetableUtilizationScopeDto get scope;

  @BuiltValueField(wireName: r'interval')
  TimetableUtilizationIntervalDto get interval;

  @BuiltValueField(wireName: r'source_versions')
  TimetableUtilizationSourcesDto get sourceVersions;

  @BuiltValueField(wireName: r'completeness')
  TimetableUtilizationCompletenessDto get completeness;

  @BuiltValueField(wireName: r'totals')
  BuiltList<TimetableUtilizationTotalDto> get totals;

  TimetableUtilizationReportDto._();

  factory TimetableUtilizationReportDto([
    void updates(TimetableUtilizationReportDtoBuilder b),
  ]) = _$TimetableUtilizationReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableUtilizationReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableUtilizationReportDto> get serializer =>
      _$TimetableUtilizationReportDtoSerializer();
}

class _$TimetableUtilizationReportDtoSerializer
    implements PrimitiveSerializer<TimetableUtilizationReportDto> {
  @override
  final Iterable<Type> types = const [
    TimetableUtilizationReportDto,
    _$TimetableUtilizationReportDto,
  ];

  @override
  final String wireName = r'TimetableUtilizationReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableUtilizationReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(TimetableUtilizationScopeDto),
    );
    yield r'interval';
    yield serializers.serialize(
      object.interval,
      specifiedType: const FullType(TimetableUtilizationIntervalDto),
    );
    yield r'source_versions';
    yield serializers.serialize(
      object.sourceVersions,
      specifiedType: const FullType(TimetableUtilizationSourcesDto),
    );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(TimetableUtilizationCompletenessDto),
    );
    yield r'totals';
    yield serializers.serialize(
      object.totals,
      specifiedType: const FullType(BuiltList, [
        FullType(TimetableUtilizationTotalDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableUtilizationReportDto object, {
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
    required TimetableUtilizationReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TimetableUtilizationScopeDto),
                  )
                  as TimetableUtilizationScopeDto;
          result.scope.replace(valueDes);
          break;
        case r'interval':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableUtilizationIntervalDto,
                    ),
                  )
                  as TimetableUtilizationIntervalDto;
          result.interval.replace(valueDes);
          break;
        case r'source_versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableUtilizationSourcesDto,
                    ),
                  )
                  as TimetableUtilizationSourcesDto;
          result.sourceVersions.replace(valueDes);
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableUtilizationCompletenessDto,
                    ),
                  )
                  as TimetableUtilizationCompletenessDto;
          result.completeness.replace(valueDes);
          break;
        case r'totals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TimetableUtilizationTotalDto),
                    ]),
                  )
                  as BuiltList<TimetableUtilizationTotalDto>;
          result.totals.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableUtilizationReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableUtilizationReportDtoBuilder();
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
