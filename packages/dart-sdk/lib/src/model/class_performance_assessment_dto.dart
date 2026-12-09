//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_performance_assessment_dto.g.dart';

/// ClassPerformanceAssessmentDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [termId]
/// * [maxMarks]
@BuiltValue()
abstract class ClassPerformanceAssessmentDto
    implements
        Built<
          ClassPerformanceAssessmentDto,
          ClassPerformanceAssessmentDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  @BuiltValueField(wireName: r'max_marks')
  num get maxMarks;

  ClassPerformanceAssessmentDto._();

  factory ClassPerformanceAssessmentDto([
    void updates(ClassPerformanceAssessmentDtoBuilder b),
  ]) = _$ClassPerformanceAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassPerformanceAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassPerformanceAssessmentDto> get serializer =>
      _$ClassPerformanceAssessmentDtoSerializer();
}

class _$ClassPerformanceAssessmentDtoSerializer
    implements PrimitiveSerializer<ClassPerformanceAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    ClassPerformanceAssessmentDto,
    _$ClassPerformanceAssessmentDto,
  ];

  @override
  final String wireName = r'ClassPerformanceAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassPerformanceAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'term_id';
    yield object.termId == null
        ? null
        : serializers.serialize(
            object.termId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'max_marks';
    yield serializers.serialize(
      object.maxMarks,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassPerformanceAssessmentDto object, {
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
    required ClassPerformanceAssessmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'term_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.termId = valueDes;
          break;
        case r'max_marks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxMarks = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClassPerformanceAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassPerformanceAssessmentDtoBuilder();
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
