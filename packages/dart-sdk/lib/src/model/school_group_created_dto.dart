//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_group_created_dto.g.dart';

/// SchoolGroupCreatedDto
///
/// Properties:
/// * [id]
@BuiltValue()
abstract class SchoolGroupCreatedDto
    implements Built<SchoolGroupCreatedDto, SchoolGroupCreatedDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  SchoolGroupCreatedDto._();

  factory SchoolGroupCreatedDto(
      [void updates(SchoolGroupCreatedDtoBuilder b)]) = _$SchoolGroupCreatedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolGroupCreatedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolGroupCreatedDto> get serializer =>
      _$SchoolGroupCreatedDtoSerializer();
}

class _$SchoolGroupCreatedDtoSerializer
    implements PrimitiveSerializer<SchoolGroupCreatedDto> {
  @override
  final Iterable<Type> types = const [
    SchoolGroupCreatedDto,
    _$SchoolGroupCreatedDto
  ];

  @override
  final String wireName = r'SchoolGroupCreatedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolGroupCreatedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolGroupCreatedDto object, {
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
    required SchoolGroupCreatedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolGroupCreatedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolGroupCreatedDtoBuilder();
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
