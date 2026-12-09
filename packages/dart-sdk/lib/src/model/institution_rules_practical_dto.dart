//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_practical_dto.g.dart';

/// InstitutionRulesPracticalDto
///
/// Properties:
/// * [required_]
/// * [minimumHours]
@BuiltValue()
abstract class InstitutionRulesPracticalDto
    implements
        Built<
          InstitutionRulesPracticalDto,
          InstitutionRulesPracticalDtoBuilder
        > {
  @BuiltValueField(wireName: r'required')
  bool? get required_;

  @BuiltValueField(wireName: r'minimum_hours')
  num? get minimumHours;

  InstitutionRulesPracticalDto._();

  factory InstitutionRulesPracticalDto([
    void updates(InstitutionRulesPracticalDtoBuilder b),
  ]) = _$InstitutionRulesPracticalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesPracticalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesPracticalDto> get serializer =>
      _$InstitutionRulesPracticalDtoSerializer();
}

class _$InstitutionRulesPracticalDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesPracticalDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesPracticalDto,
    _$InstitutionRulesPracticalDto,
  ];

  @override
  final String wireName = r'InstitutionRulesPracticalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesPracticalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.required_ != null) {
      yield r'required';
      yield serializers.serialize(
        object.required_,
        specifiedType: const FullType.nullable(bool),
      );
    }
    if (object.minimumHours != null) {
      yield r'minimum_hours';
      yield serializers.serialize(
        object.minimumHours,
        specifiedType: const FullType.nullable(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesPracticalDto object, {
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
    required InstitutionRulesPracticalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.required_ = valueDes;
          break;
        case r'minimum_hours':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.minimumHours = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesPracticalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesPracticalDtoBuilder();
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
