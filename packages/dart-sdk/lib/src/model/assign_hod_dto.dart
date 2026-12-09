//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_hod_dto.g.dart';

/// AssignHodDto
///
/// Properties:
/// * [hodId] - HOD-role user id to assign
/// * [departmentId] - Target department id
@BuiltValue()
abstract class AssignHodDto
    implements Built<AssignHodDto, AssignHodDtoBuilder> {
  /// HOD-role user id to assign
  @BuiltValueField(wireName: r'hodId')
  String get hodId;

  /// Target department id
  @BuiltValueField(wireName: r'departmentId')
  String get departmentId;

  AssignHodDto._();

  factory AssignHodDto([void updates(AssignHodDtoBuilder b)]) = _$AssignHodDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignHodDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignHodDto> get serializer => _$AssignHodDtoSerializer();
}

class _$AssignHodDtoSerializer implements PrimitiveSerializer<AssignHodDto> {
  @override
  final Iterable<Type> types = const [AssignHodDto, _$AssignHodDto];

  @override
  final String wireName = r'AssignHodDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignHodDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'hodId';
    yield serializers.serialize(
      object.hodId,
      specifiedType: const FullType(String),
    );
    yield r'departmentId';
    yield serializers.serialize(
      object.departmentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignHodDto object, {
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
    required AssignHodDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'hodId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hodId = valueDes;
          break;
        case r'departmentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.departmentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignHodDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignHodDtoBuilder();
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
