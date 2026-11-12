//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_age_policy_dto.g.dart';

/// InstitutionModelAgePolicyDto
///
/// Properties:
/// * [ageOfMajorityYears] - No default: the institution supplies it.
@BuiltValue()
abstract class InstitutionModelAgePolicyDto
    implements
        Built<
          InstitutionModelAgePolicyDto,
          InstitutionModelAgePolicyDtoBuilder
        > {
  /// No default: the institution supplies it.
  @BuiltValueField(wireName: r'age_of_majority_years')
  num? get ageOfMajorityYears;

  InstitutionModelAgePolicyDto._();

  factory InstitutionModelAgePolicyDto([
    void updates(InstitutionModelAgePolicyDtoBuilder b),
  ]) = _$InstitutionModelAgePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelAgePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelAgePolicyDto> get serializer =>
      _$InstitutionModelAgePolicyDtoSerializer();
}

class _$InstitutionModelAgePolicyDtoSerializer
    implements PrimitiveSerializer<InstitutionModelAgePolicyDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelAgePolicyDto,
    _$InstitutionModelAgePolicyDto,
  ];

  @override
  final String wireName = r'InstitutionModelAgePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelAgePolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.ageOfMajorityYears != null) {
      yield r'age_of_majority_years';
      yield serializers.serialize(
        object.ageOfMajorityYears,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelAgePolicyDto object, {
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
    required InstitutionModelAgePolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'age_of_majority_years':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.ageOfMajorityYears = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelAgePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelAgePolicyDtoBuilder();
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
