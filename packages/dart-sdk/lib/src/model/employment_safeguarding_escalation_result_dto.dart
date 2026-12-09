//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_safeguarding_escalation_record_dto.dart';
import 'package:brightpath_api/src/model/employment_safeguarding_effect_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_safeguarding_escalation_result_dto.g.dart';

/// EmploymentSafeguardingEscalationResultDto
///
/// Properties:
/// * [escalation]
/// * [effect]
@BuiltValue()
abstract class EmploymentSafeguardingEscalationResultDto
    implements
        Built<
          EmploymentSafeguardingEscalationResultDto,
          EmploymentSafeguardingEscalationResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'escalation')
  EmploymentSafeguardingEscalationRecordDto get escalation;

  @BuiltValueField(wireName: r'effect')
  EmploymentSafeguardingEffectDto get effect;

  EmploymentSafeguardingEscalationResultDto._();

  factory EmploymentSafeguardingEscalationResultDto([
    void updates(EmploymentSafeguardingEscalationResultDtoBuilder b),
  ]) = _$EmploymentSafeguardingEscalationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentSafeguardingEscalationResultDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentSafeguardingEscalationResultDto> get serializer =>
      _$EmploymentSafeguardingEscalationResultDtoSerializer();
}

class _$EmploymentSafeguardingEscalationResultDtoSerializer
    implements PrimitiveSerializer<EmploymentSafeguardingEscalationResultDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentSafeguardingEscalationResultDto,
    _$EmploymentSafeguardingEscalationResultDto,
  ];

  @override
  final String wireName = r'EmploymentSafeguardingEscalationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentSafeguardingEscalationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'escalation';
    yield serializers.serialize(
      object.escalation,
      specifiedType: const FullType(EmploymentSafeguardingEscalationRecordDto),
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
    EmploymentSafeguardingEscalationResultDto object, {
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
    required EmploymentSafeguardingEscalationResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'escalation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentSafeguardingEscalationRecordDto,
                    ),
                  )
                  as EmploymentSafeguardingEscalationRecordDto;
          result.escalation.replace(valueDes);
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
  EmploymentSafeguardingEscalationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentSafeguardingEscalationResultDtoBuilder();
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
