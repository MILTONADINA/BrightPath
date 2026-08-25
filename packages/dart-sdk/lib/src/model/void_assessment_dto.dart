//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'void_assessment_dto.g.dart';

/// VoidAssessmentDto
///
/// Properties:
/// * [reason] - Reason for rejecting/voiding the assessment
@BuiltValue()
abstract class VoidAssessmentDto
    implements Built<VoidAssessmentDto, VoidAssessmentDtoBuilder> {
  /// Reason for rejecting/voiding the assessment
  @BuiltValueField(wireName: r'reason')
  String get reason;

  VoidAssessmentDto._();

  factory VoidAssessmentDto([void updates(VoidAssessmentDtoBuilder b)]) =
      _$VoidAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VoidAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VoidAssessmentDto> get serializer =>
      _$VoidAssessmentDtoSerializer();
}

class _$VoidAssessmentDtoSerializer
    implements PrimitiveSerializer<VoidAssessmentDto> {
  @override
  final Iterable<Type> types = const [VoidAssessmentDto, _$VoidAssessmentDto];

  @override
  final String wireName = r'VoidAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VoidAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    VoidAssessmentDto object, {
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
    required VoidAssessmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VoidAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VoidAssessmentDtoBuilder();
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
