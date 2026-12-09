//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_decision_effect_dto.g.dart';

/// EmploymentDecisionEffectDto
///
/// Properties:
/// * [employmentEnded]
/// * [transitionRecorded]
/// * [payrollWrite]
@BuiltValue()
abstract class EmploymentDecisionEffectDto
    implements
        Built<EmploymentDecisionEffectDto, EmploymentDecisionEffectDtoBuilder> {
  @BuiltValueField(wireName: r'employmentEnded')
  bool get employmentEnded;

  @BuiltValueField(wireName: r'transitionRecorded')
  bool get transitionRecorded;

  @BuiltValueField(wireName: r'payrollWrite')
  bool get payrollWrite;

  EmploymentDecisionEffectDto._();

  factory EmploymentDecisionEffectDto([
    void updates(EmploymentDecisionEffectDtoBuilder b),
  ]) = _$EmploymentDecisionEffectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentDecisionEffectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentDecisionEffectDto> get serializer =>
      _$EmploymentDecisionEffectDtoSerializer();
}

class _$EmploymentDecisionEffectDtoSerializer
    implements PrimitiveSerializer<EmploymentDecisionEffectDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentDecisionEffectDto,
    _$EmploymentDecisionEffectDto,
  ];

  @override
  final String wireName = r'EmploymentDecisionEffectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentDecisionEffectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'employmentEnded';
    yield serializers.serialize(
      object.employmentEnded,
      specifiedType: const FullType(bool),
    );
    yield r'transitionRecorded';
    yield serializers.serialize(
      object.transitionRecorded,
      specifiedType: const FullType(bool),
    );
    yield r'payrollWrite';
    yield serializers.serialize(
      object.payrollWrite,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentDecisionEffectDto object, {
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
    required EmploymentDecisionEffectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'employmentEnded':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.employmentEnded = valueDes;
          break;
        case r'transitionRecorded':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.transitionRecorded = valueDes;
          break;
        case r'payrollWrite':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.payrollWrite = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentDecisionEffectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentDecisionEffectDtoBuilder();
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
