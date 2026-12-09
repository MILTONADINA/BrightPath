//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_grading_policy_dto.g.dart';

/// InstitutionModelGradingPolicyDto
///
/// Properties:
/// * [gradingSchemeRef] - Reference to the selected grading scheme version.
@BuiltValue()
abstract class InstitutionModelGradingPolicyDto
    implements
        Built<
          InstitutionModelGradingPolicyDto,
          InstitutionModelGradingPolicyDtoBuilder
        > {
  /// Reference to the selected grading scheme version.
  @BuiltValueField(wireName: r'grading_scheme_ref')
  String? get gradingSchemeRef;

  InstitutionModelGradingPolicyDto._();

  factory InstitutionModelGradingPolicyDto([
    void updates(InstitutionModelGradingPolicyDtoBuilder b),
  ]) = _$InstitutionModelGradingPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelGradingPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelGradingPolicyDto> get serializer =>
      _$InstitutionModelGradingPolicyDtoSerializer();
}

class _$InstitutionModelGradingPolicyDtoSerializer
    implements PrimitiveSerializer<InstitutionModelGradingPolicyDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelGradingPolicyDto,
    _$InstitutionModelGradingPolicyDto,
  ];

  @override
  final String wireName = r'InstitutionModelGradingPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelGradingPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.gradingSchemeRef != null) {
      yield r'grading_scheme_ref';
      yield serializers.serialize(
        object.gradingSchemeRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelGradingPolicyDto object, {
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
    required InstitutionModelGradingPolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'grading_scheme_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gradingSchemeRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelGradingPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelGradingPolicyDtoBuilder();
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
