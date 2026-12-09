//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_chair_section_dto.g.dart';

/// CreateChairSectionDto
///
/// Properties:
/// * [courseId] - University course ID
/// * [sectionNumber] - Section number/label
/// * [semester] - Semester label
/// * [academicYearId] - Academic year ID
/// * [maxEnrollment] - Maximum enrollment
/// * [status] - Section status
@BuiltValue()
abstract class CreateChairSectionDto
    implements Built<CreateChairSectionDto, CreateChairSectionDtoBuilder> {
  /// University course ID
  @BuiltValueField(wireName: r'courseId')
  String get courseId;

  /// Section number/label
  @BuiltValueField(wireName: r'sectionNumber')
  String get sectionNumber;

  /// Semester label
  @BuiltValueField(wireName: r'semester')
  String get semester;

  /// Academic year ID
  @BuiltValueField(wireName: r'academicYearId')
  String get academicYearId;

  /// Maximum enrollment
  @BuiltValueField(wireName: r'maxEnrollment')
  num? get maxEnrollment;

  /// Section status
  @BuiltValueField(wireName: r'status')
  String? get status;

  CreateChairSectionDto._();

  factory CreateChairSectionDto([
    void updates(CreateChairSectionDtoBuilder b),
  ]) = _$CreateChairSectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateChairSectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateChairSectionDto> get serializer =>
      _$CreateChairSectionDtoSerializer();
}

class _$CreateChairSectionDtoSerializer
    implements PrimitiveSerializer<CreateChairSectionDto> {
  @override
  final Iterable<Type> types = const [
    CreateChairSectionDto,
    _$CreateChairSectionDto,
  ];

  @override
  final String wireName = r'CreateChairSectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateChairSectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'courseId';
    yield serializers.serialize(
      object.courseId,
      specifiedType: const FullType(String),
    );
    yield r'sectionNumber';
    yield serializers.serialize(
      object.sectionNumber,
      specifiedType: const FullType(String),
    );
    yield r'semester';
    yield serializers.serialize(
      object.semester,
      specifiedType: const FullType(String),
    );
    yield r'academicYearId';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    if (object.maxEnrollment != null) {
      yield r'maxEnrollment';
      yield serializers.serialize(
        object.maxEnrollment,
        specifiedType: const FullType(num),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateChairSectionDto object, {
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
    required CreateChairSectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'courseId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseId = valueDes;
          break;
        case r'sectionNumber':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sectionNumber = valueDes;
          break;
        case r'semester':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.semester = valueDes;
          break;
        case r'academicYearId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'maxEnrollment':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxEnrollment = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateChairSectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateChairSectionDtoBuilder();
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
