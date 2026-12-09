//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'portal_reading_assessment_dto.g.dart';

/// PortalReadingAssessmentDto
///
/// Properties:
/// * [readingLevel] - Reading level
/// * [fluencyWpm] - Fluency (words per minute)
/// * [accuracyPercent] - Accuracy percentage
@BuiltValue()
abstract class PortalReadingAssessmentDto
    implements
        Built<PortalReadingAssessmentDto, PortalReadingAssessmentDtoBuilder> {
  /// Reading level
  @BuiltValueField(wireName: r'reading_level')
  String get readingLevel;

  /// Fluency (words per minute)
  @BuiltValueField(wireName: r'fluency_wpm')
  num? get fluencyWpm;

  /// Accuracy percentage
  @BuiltValueField(wireName: r'accuracy_percent')
  num? get accuracyPercent;

  PortalReadingAssessmentDto._();

  factory PortalReadingAssessmentDto([
    void updates(PortalReadingAssessmentDtoBuilder b),
  ]) = _$PortalReadingAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PortalReadingAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PortalReadingAssessmentDto> get serializer =>
      _$PortalReadingAssessmentDtoSerializer();
}

class _$PortalReadingAssessmentDtoSerializer
    implements PrimitiveSerializer<PortalReadingAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    PortalReadingAssessmentDto,
    _$PortalReadingAssessmentDto,
  ];

  @override
  final String wireName = r'PortalReadingAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PortalReadingAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reading_level';
    yield serializers.serialize(
      object.readingLevel,
      specifiedType: const FullType(String),
    );
    if (object.fluencyWpm != null) {
      yield r'fluency_wpm';
      yield serializers.serialize(
        object.fluencyWpm,
        specifiedType: const FullType(num),
      );
    }
    if (object.accuracyPercent != null) {
      yield r'accuracy_percent';
      yield serializers.serialize(
        object.accuracyPercent,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PortalReadingAssessmentDto object, {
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
    required PortalReadingAssessmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reading_level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.readingLevel = valueDes;
          break;
        case r'fluency_wpm':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.fluencyWpm = valueDes;
          break;
        case r'accuracy_percent':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.accuracyPercent = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PortalReadingAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PortalReadingAssessmentDtoBuilder();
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
