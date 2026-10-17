//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'pending_assessment_dto_terms.g.dart';

/// PendingAssessmentDtoTerms
///
/// Properties:
/// * [name]
@BuiltValue()
abstract class PendingAssessmentDtoTerms
    implements
        Built<PendingAssessmentDtoTerms, PendingAssessmentDtoTermsBuilder> {
  @BuiltValueField(wireName: r'name')
  String? get name;

  PendingAssessmentDtoTerms._();

  factory PendingAssessmentDtoTerms([
    void updates(PendingAssessmentDtoTermsBuilder b),
  ]) = _$PendingAssessmentDtoTerms;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PendingAssessmentDtoTermsBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PendingAssessmentDtoTerms> get serializer =>
      _$PendingAssessmentDtoTermsSerializer();
}

class _$PendingAssessmentDtoTermsSerializer
    implements PrimitiveSerializer<PendingAssessmentDtoTerms> {
  @override
  final Iterable<Type> types = const [
    PendingAssessmentDtoTerms,
    _$PendingAssessmentDtoTerms,
  ];

  @override
  final String wireName = r'PendingAssessmentDtoTerms';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PendingAssessmentDtoTerms object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PendingAssessmentDtoTerms object, {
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
    required PendingAssessmentDtoTermsBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PendingAssessmentDtoTerms deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PendingAssessmentDtoTermsBuilder();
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
