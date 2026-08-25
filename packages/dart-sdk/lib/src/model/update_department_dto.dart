//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_department_dto.g.dart';

/// UpdateDepartmentDto
///
/// Properties:
/// * [name] - Department name
/// * [code] - Department code (uppercase letters and numbers only)
/// * [facultyId] - Faculty identifier
/// * [description] - Department description
/// * [chairId] - Department chair identifier
/// * [isActive] - Whether the department is active
@BuiltValue()
abstract class UpdateDepartmentDto
    implements Built<UpdateDepartmentDto, UpdateDepartmentDtoBuilder> {
  /// Department name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Department code (uppercase letters and numbers only)
  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Faculty identifier
  @BuiltValueField(wireName: r'faculty_id')
  String? get facultyId;

  /// Department description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Department chair identifier
  @BuiltValueField(wireName: r'chair_id')
  String? get chairId;

  /// Whether the department is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  UpdateDepartmentDto._();

  factory UpdateDepartmentDto([void updates(UpdateDepartmentDtoBuilder b)]) =
      _$UpdateDepartmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateDepartmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateDepartmentDto> get serializer =>
      _$UpdateDepartmentDtoSerializer();
}

class _$UpdateDepartmentDtoSerializer
    implements PrimitiveSerializer<UpdateDepartmentDto> {
  @override
  final Iterable<Type> types = const [
    UpdateDepartmentDto,
    _$UpdateDepartmentDto,
  ];

  @override
  final String wireName = r'UpdateDepartmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateDepartmentDto object, {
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
    if (object.facultyId != null) {
      yield r'faculty_id';
      yield serializers.serialize(
        object.facultyId,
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
    if (object.chairId != null) {
      yield r'chair_id';
      yield serializers.serialize(
        object.chairId,
        specifiedType: const FullType.nullable(String),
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
    UpdateDepartmentDto object, {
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
    required UpdateDepartmentDtoBuilder result,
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.chairId = valueDes;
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
  UpdateDepartmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateDepartmentDtoBuilder();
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
