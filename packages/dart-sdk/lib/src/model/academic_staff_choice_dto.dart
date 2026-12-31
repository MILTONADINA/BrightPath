//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_staff_choice_dto.g.dart';

/// AcademicStaffChoiceDto
///
/// Properties:
/// * [id]
/// * [displayName]
@BuiltValue()
abstract class AcademicStaffChoiceDto
    implements Built<AcademicStaffChoiceDto, AcademicStaffChoiceDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'display_name')
  String? get displayName;

  AcademicStaffChoiceDto._();

  factory AcademicStaffChoiceDto(
          [void updates(AcademicStaffChoiceDtoBuilder b)]) =
      _$AcademicStaffChoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicStaffChoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicStaffChoiceDto> get serializer =>
      _$AcademicStaffChoiceDtoSerializer();
}

class _$AcademicStaffChoiceDtoSerializer
    implements PrimitiveSerializer<AcademicStaffChoiceDto> {
  @override
  final Iterable<Type> types = const [
    AcademicStaffChoiceDto,
    _$AcademicStaffChoiceDto
  ];

  @override
  final String wireName = r'AcademicStaffChoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicStaffChoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'display_name';
    yield object.displayName == null
        ? null
        : serializers.serialize(
            object.displayName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicStaffChoiceDto object, {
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
    required AcademicStaffChoiceDtoBuilder result,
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
        case r'display_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.displayName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicStaffChoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicStaffChoiceDtoBuilder();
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
