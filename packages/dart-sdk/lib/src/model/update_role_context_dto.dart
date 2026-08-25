//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_role_context_dto.g.dart';

/// UpdateRoleContextDto
///
/// Properties:
/// * [role] - Role name
/// * [department] - Department context
/// * [title] - Title context
@BuiltValue()
abstract class UpdateRoleContextDto
    implements Built<UpdateRoleContextDto, UpdateRoleContextDtoBuilder> {
  /// Role name
  @BuiltValueField(wireName: r'role')
  String? get role;

  /// Department context
  @BuiltValueField(wireName: r'department')
  String? get department;

  /// Title context
  @BuiltValueField(wireName: r'title')
  String? get title;

  UpdateRoleContextDto._();

  factory UpdateRoleContextDto([void updates(UpdateRoleContextDtoBuilder b)]) =
      _$UpdateRoleContextDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateRoleContextDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateRoleContextDto> get serializer =>
      _$UpdateRoleContextDtoSerializer();
}

class _$UpdateRoleContextDtoSerializer
    implements PrimitiveSerializer<UpdateRoleContextDto> {
  @override
  final Iterable<Type> types = const [
    UpdateRoleContextDto,
    _$UpdateRoleContextDto,
  ];

  @override
  final String wireName = r'UpdateRoleContextDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateRoleContextDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.role != null) {
      yield r'role';
      yield serializers.serialize(
        object.role,
        specifiedType: const FullType(String),
      );
    }
    if (object.department != null) {
      yield r'department';
      yield serializers.serialize(
        object.department,
        specifiedType: const FullType(String),
      );
    }
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateRoleContextDto object, {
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
    required UpdateRoleContextDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.role = valueDes;
          break;
        case r'department':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.department = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateRoleContextDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateRoleContextDtoBuilder();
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
