//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_class_dto.g.dart';

/// UpdateClassDto
///
/// Properties:
/// * [name] - Class name
/// * [code] - Class code
/// * [academicYearId] - Academic year identifier
/// * [gradeLevelId] - Grade level identifier
/// * [classTeacherId] - Class teacher identifier
/// * [capacity] - Maximum student capacity
/// * [roomNumber] - Room number
@BuiltValue()
abstract class UpdateClassDto
    implements Built<UpdateClassDto, UpdateClassDtoBuilder> {
  /// Class name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Class code
  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Academic year identifier
  @BuiltValueField(wireName: r'academic_year_id')
  String? get academicYearId;

  /// Grade level identifier
  @BuiltValueField(wireName: r'grade_level_id')
  String? get gradeLevelId;

  /// Class teacher identifier
  @BuiltValueField(wireName: r'class_teacher_id')
  String? get classTeacherId;

  /// Maximum student capacity
  @BuiltValueField(wireName: r'capacity')
  num? get capacity;

  /// Room number
  @BuiltValueField(wireName: r'room_number')
  String? get roomNumber;

  UpdateClassDto._();

  factory UpdateClassDto([void updates(UpdateClassDtoBuilder b)]) =
      _$UpdateClassDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateClassDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateClassDto> get serializer =>
      _$UpdateClassDtoSerializer();
}

class _$UpdateClassDtoSerializer
    implements PrimitiveSerializer<UpdateClassDto> {
  @override
  final Iterable<Type> types = const [UpdateClassDto, _$UpdateClassDto];

  @override
  final String wireName = r'UpdateClassDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateClassDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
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
    if (object.gradeLevelId != null) {
      yield r'grade_level_id';
      yield serializers.serialize(
        object.gradeLevelId,
        specifiedType: const FullType(String),
      );
    }
    if (object.classTeacherId != null) {
      yield r'class_teacher_id';
      yield serializers.serialize(
        object.classTeacherId,
        specifiedType: const FullType(String),
      );
    }
    if (object.capacity != null) {
      yield r'capacity';
      yield serializers.serialize(
        object.capacity,
        specifiedType: const FullType(num),
      );
    }
    if (object.roomNumber != null) {
      yield r'room_number';
      yield serializers.serialize(
        object.roomNumber,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateClassDto object, {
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
    required UpdateClassDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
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
        case r'grade_level_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gradeLevelId = valueDes;
          break;
        case r'class_teacher_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classTeacherId = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.capacity = valueDes;
          break;
        case r'room_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roomNumber = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateClassDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateClassDtoBuilder();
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
