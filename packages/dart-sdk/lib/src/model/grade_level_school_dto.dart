//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grade_level_school_dto.g.dart';

/// GradeLevelSchoolDto
///
/// Properties:
/// * [id]
/// * [name]
@BuiltValue()
abstract class GradeLevelSchoolDto
    implements Built<GradeLevelSchoolDto, GradeLevelSchoolDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  GradeLevelSchoolDto._();

  factory GradeLevelSchoolDto([void updates(GradeLevelSchoolDtoBuilder b)]) =
      _$GradeLevelSchoolDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradeLevelSchoolDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradeLevelSchoolDto> get serializer =>
      _$GradeLevelSchoolDtoSerializer();
}

class _$GradeLevelSchoolDtoSerializer
    implements PrimitiveSerializer<GradeLevelSchoolDto> {
  @override
  final Iterable<Type> types = const [
    GradeLevelSchoolDto,
    _$GradeLevelSchoolDto
  ];

  @override
  final String wireName = r'GradeLevelSchoolDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradeLevelSchoolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradeLevelSchoolDto object, {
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
    required GradeLevelSchoolDtoBuilder result,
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
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradeLevelSchoolDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradeLevelSchoolDtoBuilder();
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
