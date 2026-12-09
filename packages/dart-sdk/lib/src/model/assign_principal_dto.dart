//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_principal_dto.g.dart';

/// AssignPrincipalDto
///
/// Properties:
/// * [userId] - User ID (UUID) to assign as principal
@BuiltValue()
abstract class AssignPrincipalDto
    implements Built<AssignPrincipalDto, AssignPrincipalDtoBuilder> {
  /// User ID (UUID) to assign as principal
  @BuiltValueField(wireName: r'userId')
  String get userId;

  AssignPrincipalDto._();

  factory AssignPrincipalDto([void updates(AssignPrincipalDtoBuilder b)]) =
      _$AssignPrincipalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignPrincipalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignPrincipalDto> get serializer =>
      _$AssignPrincipalDtoSerializer();
}

class _$AssignPrincipalDtoSerializer
    implements PrimitiveSerializer<AssignPrincipalDto> {
  @override
  final Iterable<Type> types = const [AssignPrincipalDto, _$AssignPrincipalDto];

  @override
  final String wireName = r'AssignPrincipalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignPrincipalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'userId';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignPrincipalDto object, {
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
    required AssignPrincipalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignPrincipalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignPrincipalDtoBuilder();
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
