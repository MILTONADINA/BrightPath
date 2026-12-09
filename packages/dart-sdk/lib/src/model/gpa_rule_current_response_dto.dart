//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/gpa_rule_treatments_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'gpa_rule_current_response_dto.g.dart';

/// GpaRuleCurrentResponseDto
///
/// Properties:
/// * [versionNo]
/// * [treatments]
@BuiltValue()
abstract class GpaRuleCurrentResponseDto
    implements
        Built<GpaRuleCurrentResponseDto, GpaRuleCurrentResponseDtoBuilder> {
  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'treatments')
  GpaRuleTreatmentsResponseDto get treatments;

  GpaRuleCurrentResponseDto._();

  factory GpaRuleCurrentResponseDto([
    void updates(GpaRuleCurrentResponseDtoBuilder b),
  ]) = _$GpaRuleCurrentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GpaRuleCurrentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GpaRuleCurrentResponseDto> get serializer =>
      _$GpaRuleCurrentResponseDtoSerializer();
}

class _$GpaRuleCurrentResponseDtoSerializer
    implements PrimitiveSerializer<GpaRuleCurrentResponseDto> {
  @override
  final Iterable<Type> types = const [
    GpaRuleCurrentResponseDto,
    _$GpaRuleCurrentResponseDto,
  ];

  @override
  final String wireName = r'GpaRuleCurrentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GpaRuleCurrentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'treatments';
    yield serializers.serialize(
      object.treatments,
      specifiedType: const FullType(GpaRuleTreatmentsResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GpaRuleCurrentResponseDto object, {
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
    required GpaRuleCurrentResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'treatments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(GpaRuleTreatmentsResponseDto),
                  )
                  as GpaRuleTreatmentsResponseDto;
          result.treatments.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GpaRuleCurrentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GpaRuleCurrentResponseDtoBuilder();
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
