//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_correct_grade_dto.g.dart';

/// AcademicPublicationCorrectGradeDto
///
/// Properties:
/// * [intentId]
/// * [value] - Corrected decimal score
/// * [reason]
@BuiltValue()
abstract class AcademicPublicationCorrectGradeDto
    implements
        Built<
          AcademicPublicationCorrectGradeDto,
          AcademicPublicationCorrectGradeDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Corrected decimal score
  @BuiltValueField(wireName: r'value')
  String get value;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  AcademicPublicationCorrectGradeDto._();

  factory AcademicPublicationCorrectGradeDto([
    void updates(AcademicPublicationCorrectGradeDtoBuilder b),
  ]) = _$AcademicPublicationCorrectGradeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationCorrectGradeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationCorrectGradeDto> get serializer =>
      _$AcademicPublicationCorrectGradeDtoSerializer();
}

class _$AcademicPublicationCorrectGradeDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationCorrectGradeDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationCorrectGradeDto,
    _$AcademicPublicationCorrectGradeDto,
  ];

  @override
  final String wireName = r'AcademicPublicationCorrectGradeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationCorrectGradeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationCorrectGradeDto object, {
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
    required AcademicPublicationCorrectGradeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.value = valueDes;
          break;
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
  AcademicPublicationCorrectGradeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationCorrectGradeDtoBuilder();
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
