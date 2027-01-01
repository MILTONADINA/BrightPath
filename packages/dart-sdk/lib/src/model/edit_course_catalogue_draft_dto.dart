//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'edit_course_catalogue_draft_dto.g.dart';

/// EditCourseCatalogueDraftDto
///
/// Properties:
/// * [code]
/// * [name]
/// * [description]
/// * [credits]
/// * [lectureHours]
/// * [labHours]
/// * [tutorialHours]
/// * [expectedRevision] - The draft revision last read
@BuiltValue()
abstract class EditCourseCatalogueDraftDto
    implements
        Built<EditCourseCatalogueDraftDto, EditCourseCatalogueDraftDtoBuilder> {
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

  /// The draft revision last read
  @BuiltValueField(wireName: r'expected_revision')
  num get expectedRevision;

  EditCourseCatalogueDraftDto._();

  factory EditCourseCatalogueDraftDto(
          [void updates(EditCourseCatalogueDraftDtoBuilder b)]) =
      _$EditCourseCatalogueDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EditCourseCatalogueDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EditCourseCatalogueDraftDto> get serializer =>
      _$EditCourseCatalogueDraftDtoSerializer();
}

class _$EditCourseCatalogueDraftDtoSerializer
    implements PrimitiveSerializer<EditCourseCatalogueDraftDto> {
  @override
  final Iterable<Type> types = const [
    EditCourseCatalogueDraftDto,
    _$EditCourseCatalogueDraftDto
  ];

  @override
  final String wireName = r'EditCourseCatalogueDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EditCourseCatalogueDraftDto object, {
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
    yield r'expected_revision';
    yield serializers.serialize(
      object.expectedRevision,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EditCourseCatalogueDraftDto object, {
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
    required EditCourseCatalogueDraftDtoBuilder result,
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
        case r'expected_revision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedRevision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EditCourseCatalogueDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EditCourseCatalogueDraftDtoBuilder();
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
