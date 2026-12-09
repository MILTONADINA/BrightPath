//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_batch_academic_year_option_dto.g.dart';

/// LearnerBatchAcademicYearOptionDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [startDate]
/// * [endDate]
/// * [isCurrent]
@BuiltValue()
abstract class LearnerBatchAcademicYearOptionDto
    implements
        Built<
          LearnerBatchAcademicYearOptionDto,
          LearnerBatchAcademicYearOptionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'start_date')
  Date get startDate;

  @BuiltValueField(wireName: r'end_date')
  Date get endDate;

  @BuiltValueField(wireName: r'is_current')
  bool get isCurrent;

  LearnerBatchAcademicYearOptionDto._();

  factory LearnerBatchAcademicYearOptionDto([
    void updates(LearnerBatchAcademicYearOptionDtoBuilder b),
  ]) = _$LearnerBatchAcademicYearOptionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerBatchAcademicYearOptionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerBatchAcademicYearOptionDto> get serializer =>
      _$LearnerBatchAcademicYearOptionDtoSerializer();
}

class _$LearnerBatchAcademicYearOptionDtoSerializer
    implements PrimitiveSerializer<LearnerBatchAcademicYearOptionDto> {
  @override
  final Iterable<Type> types = const [
    LearnerBatchAcademicYearOptionDto,
    _$LearnerBatchAcademicYearOptionDto,
  ];

  @override
  final String wireName = r'LearnerBatchAcademicYearOptionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerBatchAcademicYearOptionDto object, {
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
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(Date),
    );
    yield r'end_date';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(Date),
    );
    yield r'is_current';
    yield serializers.serialize(
      object.isCurrent,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerBatchAcademicYearOptionDto object, {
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
    required LearnerBatchAcademicYearOptionDtoBuilder result,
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
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.endDate = valueDes;
          break;
        case r'is_current':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isCurrent = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerBatchAcademicYearOptionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerBatchAcademicYearOptionDtoBuilder();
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
