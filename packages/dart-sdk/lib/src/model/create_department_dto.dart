//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_department_dto.g.dart';

/// CreateDepartmentDto
///
/// Properties:
/// * [name] - Department name
/// * [code] - Department code (uppercase letters and numbers only)
/// * [facultyId] - Faculty identifier
/// * [description] - Department description
/// * [chairId] - Department chair identifier
@BuiltValue()
abstract class CreateDepartmentDto
    implements Built<CreateDepartmentDto, CreateDepartmentDtoBuilder> {
  /// Department name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Department code (uppercase letters and numbers only)
  @BuiltValueField(wireName: r'code')
  String get code;

  /// Faculty identifier
  @BuiltValueField(wireName: r'faculty_id')
  String get facultyId;

  /// Department description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Department chair identifier
  @BuiltValueField(wireName: r'chair_id')
  String? get chairId;

  CreateDepartmentDto._();

  factory CreateDepartmentDto([void updates(CreateDepartmentDtoBuilder b)]) =
      _$CreateDepartmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateDepartmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateDepartmentDto> get serializer =>
      _$CreateDepartmentDtoSerializer();
}

class _$CreateDepartmentDtoSerializer
    implements PrimitiveSerializer<CreateDepartmentDto> {
  @override
  final Iterable<Type> types = const [
    CreateDepartmentDto,
    _$CreateDepartmentDto,
  ];

  @override
  final String wireName = r'CreateDepartmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateDepartmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'faculty_id';
    yield serializers.serialize(
      object.facultyId,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.chairId != null) {
      yield r'chair_id';
      yield serializers.serialize(
        object.chairId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateDepartmentDto object, {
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
    required CreateDepartmentDtoBuilder result,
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
        case r'faculty_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.facultyId = valueDes;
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
        case r'chair_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.chairId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateDepartmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateDepartmentDtoBuilder();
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
