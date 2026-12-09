//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_safeguarding_status_dto.dart';
import 'package:brightpath_api/src/model/employment_safeguarding_effect_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_safeguarding_report_result_dto.g.dart';

/// EmploymentSafeguardingReportResultDto
///
/// Properties:
/// * [report]
/// * [effect]
@BuiltValue()
abstract class EmploymentSafeguardingReportResultDto
    implements
        Built<
          EmploymentSafeguardingReportResultDto,
          EmploymentSafeguardingReportResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'report')
  EmploymentSafeguardingStatusDto get report;

  @BuiltValueField(wireName: r'effect')
  EmploymentSafeguardingEffectDto get effect;

  EmploymentSafeguardingReportResultDto._();

  factory EmploymentSafeguardingReportResultDto([
    void updates(EmploymentSafeguardingReportResultDtoBuilder b),
  ]) = _$EmploymentSafeguardingReportResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentSafeguardingReportResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentSafeguardingReportResultDto> get serializer =>
      _$EmploymentSafeguardingReportResultDtoSerializer();
}

class _$EmploymentSafeguardingReportResultDtoSerializer
    implements PrimitiveSerializer<EmploymentSafeguardingReportResultDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentSafeguardingReportResultDto,
    _$EmploymentSafeguardingReportResultDto,
  ];

  @override
  final String wireName = r'EmploymentSafeguardingReportResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentSafeguardingReportResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'report';
    yield serializers.serialize(
      object.report,
      specifiedType: const FullType(EmploymentSafeguardingStatusDto),
    );
    yield r'effect';
    yield serializers.serialize(
      object.effect,
      specifiedType: const FullType(EmploymentSafeguardingEffectDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentSafeguardingReportResultDto object, {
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
    required EmploymentSafeguardingReportResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'report':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentSafeguardingStatusDto,
                    ),
                  )
                  as EmploymentSafeguardingStatusDto;
          result.report.replace(valueDes);
          break;
        case r'effect':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentSafeguardingEffectDto,
                    ),
                  )
                  as EmploymentSafeguardingEffectDto;
          result.effect.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentSafeguardingReportResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentSafeguardingReportResultDtoBuilder();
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
