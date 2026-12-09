//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrollment_grade_level_ref_dto.g.dart';

/// EnrollmentGradeLevelRefDto
///
/// Properties:
/// * [id]
/// * [name]
@BuiltValue()
abstract class EnrollmentGradeLevelRefDto
    implements
        Built<EnrollmentGradeLevelRefDto, EnrollmentGradeLevelRefDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  EnrollmentGradeLevelRefDto._();

  factory EnrollmentGradeLevelRefDto([
    void updates(EnrollmentGradeLevelRefDtoBuilder b),
  ]) = _$EnrollmentGradeLevelRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrollmentGradeLevelRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrollmentGradeLevelRefDto> get serializer =>
      _$EnrollmentGradeLevelRefDtoSerializer();
}

class _$EnrollmentGradeLevelRefDtoSerializer
    implements PrimitiveSerializer<EnrollmentGradeLevelRefDto> {
  @override
  final Iterable<Type> types = const [
    EnrollmentGradeLevelRefDto,
    _$EnrollmentGradeLevelRefDto,
  ];

  @override
  final String wireName = r'EnrollmentGradeLevelRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrollmentGradeLevelRefDto object, {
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
    EnrollmentGradeLevelRefDto object, {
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
    required EnrollmentGradeLevelRefDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  EnrollmentGradeLevelRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrollmentGradeLevelRefDtoBuilder();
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
