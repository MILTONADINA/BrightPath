//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_timetable_dto.g.dart';

/// UpdateTimetableDto
///
/// Properties:
/// * [name] - Timetable name
/// * [academicYearId] - Academic year ID
/// * [termId] - Term ID
/// * [isActive] - Active status
/// * [description] - Description
@BuiltValue()
abstract class UpdateTimetableDto implements Built<UpdateTimetableDto, UpdateTimetableDtoBuilder> {
  /// Timetable name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Academic year ID
  @BuiltValueField(wireName: r'academic_year_id')
  String? get academicYearId;

  /// Term ID
  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  /// Active status
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  /// Description
  @BuiltValueField(wireName: r'description')
  String? get description;

  UpdateTimetableDto._();

  factory UpdateTimetableDto([void updates(UpdateTimetableDtoBuilder b)]) = _$UpdateTimetableDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateTimetableDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateTimetableDto> get serializer => _$UpdateTimetableDtoSerializer();
}

class _$UpdateTimetableDtoSerializer implements PrimitiveSerializer<UpdateTimetableDto> {
  @override
  final Iterable<Type> types = const [UpdateTimetableDto, _$UpdateTimetableDto];

  @override
  final String wireName = r'UpdateTimetableDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateTimetableDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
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
    if (object.termId != null) {
      yield r'term_id';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateTimetableDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UpdateTimetableDtoBuilder result,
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
        case r'academic_year_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.academicYearId = valueDes;
          break;
        case r'term_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.termId = valueDes;
          break;
        case r'is_active':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isActive = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateTimetableDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateTimetableDtoBuilder();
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

