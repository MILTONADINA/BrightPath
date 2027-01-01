//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'new_department_dto.g.dart';

/// NewDepartmentDto
///
/// Properties:
/// * [name] - Department name
/// * [code] - Department code (uppercase letters and numbers only)
/// * [facultyId] - Faculty identifier
@BuiltValue()
abstract class NewDepartmentDto
    implements Built<NewDepartmentDto, NewDepartmentDtoBuilder> {
  /// Department name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Department code (uppercase letters and numbers only)
  @BuiltValueField(wireName: r'code')
  String get code;

  /// Faculty identifier
  @BuiltValueField(wireName: r'faculty_id')
  String get facultyId;

  NewDepartmentDto._();

  factory NewDepartmentDto([void updates(NewDepartmentDtoBuilder b)]) =
      _$NewDepartmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NewDepartmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NewDepartmentDto> get serializer =>
      _$NewDepartmentDtoSerializer();
}

class _$NewDepartmentDtoSerializer
    implements PrimitiveSerializer<NewDepartmentDto> {
  @override
  final Iterable<Type> types = const [NewDepartmentDto, _$NewDepartmentDto];

  @override
  final String wireName = r'NewDepartmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NewDepartmentDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    NewDepartmentDto object, {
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
    required NewDepartmentDtoBuilder result,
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
        case r'faculty_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.facultyId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NewDepartmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NewDepartmentDtoBuilder();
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
