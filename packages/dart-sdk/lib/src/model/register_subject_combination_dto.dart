//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'register_subject_combination_dto.g.dart';

/// RegisterSubjectCombinationDto
///
/// Properties:
/// * [combinationId] - Combination identifier
/// * [studentId] - Student identifier
/// * [academicYearId] - Academic year identifier
@BuiltValue()
abstract class RegisterSubjectCombinationDto
    implements
        Built<
          RegisterSubjectCombinationDto,
          RegisterSubjectCombinationDtoBuilder
        > {
  /// Combination identifier
  @BuiltValueField(wireName: r'combination_id')
  String get combinationId;

  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  /// Academic year identifier
  @BuiltValueField(wireName: r'academic_year_id')
  String? get academicYearId;

  RegisterSubjectCombinationDto._();

  factory RegisterSubjectCombinationDto([
    void updates(RegisterSubjectCombinationDtoBuilder b),
  ]) = _$RegisterSubjectCombinationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RegisterSubjectCombinationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RegisterSubjectCombinationDto> get serializer =>
      _$RegisterSubjectCombinationDtoSerializer();
}

class _$RegisterSubjectCombinationDtoSerializer
    implements PrimitiveSerializer<RegisterSubjectCombinationDto> {
  @override
  final Iterable<Type> types = const [
    RegisterSubjectCombinationDto,
    _$RegisterSubjectCombinationDto,
  ];

  @override
  final String wireName = r'RegisterSubjectCombinationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RegisterSubjectCombinationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'combination_id';
    yield serializers.serialize(
      object.combinationId,
      specifiedType: const FullType(String),
    );
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.academicYearId != null) {
      yield r'academic_year_id';
      yield serializers.serialize(
        object.academicYearId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RegisterSubjectCombinationDto object, {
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
    required RegisterSubjectCombinationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'combination_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.combinationId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RegisterSubjectCombinationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RegisterSubjectCombinationDtoBuilder();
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
