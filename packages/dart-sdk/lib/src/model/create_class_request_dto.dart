//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_class_request_dto.g.dart';

/// CreateClassRequestDto
///
/// Properties:
/// * [name] - Class name
/// * [code] - Class code
/// * [organizationId] - Organization identifier
/// * [academicYearId] - Academic year identifier
/// * [gradeLevelId] - Grade level identifier
/// * [classTeacherId] - Class teacher identifier
/// * [capacity] - Maximum student capacity
/// * [roomNumber] - Room number
/// * [intentId] - One per filled form; a retry keeps it
@BuiltValue()
abstract class CreateClassRequestDto
    implements Built<CreateClassRequestDto, CreateClassRequestDtoBuilder> {
  /// Class name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Class code
  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Organization identifier
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Academic year identifier
  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  /// Grade level identifier
  @BuiltValueField(wireName: r'grade_level_id')
  String get gradeLevelId;

  /// Class teacher identifier
  @BuiltValueField(wireName: r'class_teacher_id')
  String? get classTeacherId;

  /// Maximum student capacity
  @BuiltValueField(wireName: r'capacity')
  num? get capacity;

  /// Room number
  @BuiltValueField(wireName: r'room_number')
  String? get roomNumber;

  /// One per filled form; a retry keeps it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CreateClassRequestDto._();

  factory CreateClassRequestDto(
      [void updates(CreateClassRequestDtoBuilder b)]) = _$CreateClassRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateClassRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateClassRequestDto> get serializer =>
      _$CreateClassRequestDtoSerializer();
}

class _$CreateClassRequestDtoSerializer
    implements PrimitiveSerializer<CreateClassRequestDto> {
  @override
  final Iterable<Type> types = const [
    CreateClassRequestDto,
    _$CreateClassRequestDto
  ];

  @override
  final String wireName = r'CreateClassRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateClassRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(String),
      );
    }
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'grade_level_id';
    yield serializers.serialize(
      object.gradeLevelId,
      specifiedType: const FullType(String),
    );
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
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateClassRequestDto object, {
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
    required CreateClassRequestDtoBuilder result,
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
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.academicYearId = valueDes;
          break;
        case r'grade_level_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.gradeLevelId = valueDes;
          break;
        case r'class_teacher_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.classTeacherId = valueDes;
          break;
        case r'capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.capacity = valueDes;
          break;
        case r'room_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.roomNumber = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateClassRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateClassRequestDtoBuilder();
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
