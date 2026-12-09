//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_faculty_dto.g.dart';

/// CreateFacultyDto
///
/// Properties:
/// * [organizationId] - Owning organization identifier
/// * [facultyName] - Faculty name
/// * [facultyCode] - Faculty code (uppercase letters and numbers only)
/// * [deanId] - Dean identifier
/// * [description] - Faculty description
/// * [establishedYear] - Year the faculty was established
@BuiltValue()
abstract class CreateFacultyDto
    implements Built<CreateFacultyDto, CreateFacultyDtoBuilder> {
  /// Owning organization identifier
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Faculty name
  @BuiltValueField(wireName: r'faculty_name')
  String get facultyName;

  /// Faculty code (uppercase letters and numbers only)
  @BuiltValueField(wireName: r'faculty_code')
  String get facultyCode;

  /// Dean identifier
  @BuiltValueField(wireName: r'dean_id')
  String? get deanId;

  /// Faculty description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Year the faculty was established
  @BuiltValueField(wireName: r'established_year')
  num? get establishedYear;

  CreateFacultyDto._();

  factory CreateFacultyDto([void updates(CreateFacultyDtoBuilder b)]) =
      _$CreateFacultyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateFacultyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateFacultyDto> get serializer =>
      _$CreateFacultyDtoSerializer();
}

class _$CreateFacultyDtoSerializer
    implements PrimitiveSerializer<CreateFacultyDto> {
  @override
  final Iterable<Type> types = const [CreateFacultyDto, _$CreateFacultyDto];

  @override
  final String wireName = r'CreateFacultyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateFacultyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'faculty_name';
    yield serializers.serialize(
      object.facultyName,
      specifiedType: const FullType(String),
    );
    yield r'faculty_code';
    yield serializers.serialize(
      object.facultyCode,
      specifiedType: const FullType(String),
    );
    if (object.deanId != null) {
      yield r'dean_id';
      yield serializers.serialize(
        object.deanId,
        specifiedType: const FullType(String),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateFacultyDto object, {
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
    required CreateFacultyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateFacultyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateFacultyDtoBuilder();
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
