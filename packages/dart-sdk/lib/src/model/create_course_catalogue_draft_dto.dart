//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_course_catalogue_draft_dto.g.dart';

/// CreateCourseCatalogueDraftDto
///
/// Properties:
/// * [code]
/// * [name]
/// * [description]
/// * [credits]
/// * [lectureHours]
/// * [labHours]
/// * [tutorialHours]
/// * [intentId] - Idempotency key
/// * [courseId] - The course a new version is drafted for; omit for a new one
/// * [departmentId] - Required for a new course; a version keeps its department
@BuiltValue()
abstract class CreateCourseCatalogueDraftDto
    implements
        Built<CreateCourseCatalogueDraftDto,
            CreateCourseCatalogueDraftDtoBuilder> {
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'credits')
  num get credits;

  @BuiltValueField(wireName: r'lecture_hours')
  num? get lectureHours;

  @BuiltValueField(wireName: r'lab_hours')
  num? get labHours;

  @BuiltValueField(wireName: r'tutorial_hours')
  num? get tutorialHours;

  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The course a new version is drafted for; omit for a new one
  @BuiltValueField(wireName: r'course_id')
  String? get courseId;

  /// Required for a new course; a version keeps its department
  @BuiltValueField(wireName: r'department_id')
  String? get departmentId;

  CreateCourseCatalogueDraftDto._();

  factory CreateCourseCatalogueDraftDto(
          [void updates(CreateCourseCatalogueDraftDtoBuilder b)]) =
      _$CreateCourseCatalogueDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCourseCatalogueDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCourseCatalogueDraftDto> get serializer =>
      _$CreateCourseCatalogueDraftDtoSerializer();
}

class _$CreateCourseCatalogueDraftDtoSerializer
    implements PrimitiveSerializer<CreateCourseCatalogueDraftDto> {
  @override
  final Iterable<Type> types = const [
    CreateCourseCatalogueDraftDto,
    _$CreateCourseCatalogueDraftDto
  ];

  @override
  final String wireName = r'CreateCourseCatalogueDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCourseCatalogueDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    yield r'credits';
    yield serializers.serialize(
      object.credits,
      specifiedType: const FullType(num),
    );
    if (object.lectureHours != null) {
      yield r'lecture_hours';
      yield serializers.serialize(
        object.lectureHours,
        specifiedType: const FullType(num),
      );
    }
    if (object.labHours != null) {
      yield r'lab_hours';
      yield serializers.serialize(
        object.labHours,
        specifiedType: const FullType(num),
      );
    }
    if (object.tutorialHours != null) {
      yield r'tutorial_hours';
      yield serializers.serialize(
        object.tutorialHours,
        specifiedType: const FullType(num),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.courseId != null) {
      yield r'course_id';
      yield serializers.serialize(
        object.courseId,
        specifiedType: const FullType(String),
      );
    }
    if (object.departmentId != null) {
      yield r'department_id';
      yield serializers.serialize(
        object.departmentId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateCourseCatalogueDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateCourseCatalogueDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
          break;
        case r'credits':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.credits = valueDes;
          break;
        case r'lecture_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.lectureHours = valueDes;
          break;
        case r'lab_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.labHours = valueDes;
          break;
        case r'tutorial_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.tutorialHours = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'course_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.courseId = valueDes;
          break;
        case r'department_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.departmentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateCourseCatalogueDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCourseCatalogueDraftDtoBuilder();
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
