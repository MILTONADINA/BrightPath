//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_faculty_dto.g.dart';

/// UpdateFacultyDto
///
/// Properties:
/// * [facultyName] - Faculty name
/// * [facultyCode] - Faculty code (uppercase letters and numbers only)
/// * [deanId] - Dean identifier
/// * [description] - Faculty description
/// * [establishedYear] - Year the faculty was established
/// * [isActive] - Whether the faculty is active
@BuiltValue()
abstract class UpdateFacultyDto
    implements Built<UpdateFacultyDto, UpdateFacultyDtoBuilder> {
  /// Faculty name
  @BuiltValueField(wireName: r'faculty_name')
  String? get facultyName;

  /// Faculty code (uppercase letters and numbers only)
  @BuiltValueField(wireName: r'faculty_code')
  String? get facultyCode;

  /// Dean identifier
  @BuiltValueField(wireName: r'dean_id')
  String? get deanId;

  /// Faculty description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Year the faculty was established
  @BuiltValueField(wireName: r'established_year')
  num? get establishedYear;

  /// Whether the faculty is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  UpdateFacultyDto._();

  factory UpdateFacultyDto([void updates(UpdateFacultyDtoBuilder b)]) =
      _$UpdateFacultyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateFacultyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateFacultyDto> get serializer =>
      _$UpdateFacultyDtoSerializer();
}

class _$UpdateFacultyDtoSerializer
    implements PrimitiveSerializer<UpdateFacultyDto> {
  @override
  final Iterable<Type> types = const [UpdateFacultyDto, _$UpdateFacultyDto];

  @override
  final String wireName = r'UpdateFacultyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateFacultyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.facultyName != null) {
      yield r'faculty_name';
      yield serializers.serialize(
        object.facultyName,
        specifiedType: const FullType(String),
      );
    }
    if (object.facultyCode != null) {
      yield r'faculty_code';
      yield serializers.serialize(
        object.facultyCode,
        specifiedType: const FullType(String),
      );
    }
    if (object.deanId != null) {
      yield r'dean_id';
      yield serializers.serialize(
        object.deanId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.establishedYear != null) {
      yield r'established_year';
      yield serializers.serialize(
        object.establishedYear,
        specifiedType: const FullType(num),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateFacultyDto object, {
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
    required UpdateFacultyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'faculty_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.facultyName = valueDes;
          break;
        case r'faculty_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.facultyCode = valueDes;
          break;
        case r'dean_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.deanId = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'established_year':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.establishedYear = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateFacultyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateFacultyDtoBuilder();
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
