//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrollment_profile_name_ref_dto.g.dart';

/// EnrollmentProfileNameRefDto
///
/// Properties:
/// * [fullName]
@BuiltValue()
abstract class EnrollmentProfileNameRefDto
    implements
        Built<EnrollmentProfileNameRefDto, EnrollmentProfileNameRefDtoBuilder> {
  @BuiltValueField(wireName: r'full_name')
  String? get fullName;

  EnrollmentProfileNameRefDto._();

  factory EnrollmentProfileNameRefDto([
    void updates(EnrollmentProfileNameRefDtoBuilder b),
  ]) = _$EnrollmentProfileNameRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrollmentProfileNameRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrollmentProfileNameRefDto> get serializer =>
      _$EnrollmentProfileNameRefDtoSerializer();
}

class _$EnrollmentProfileNameRefDtoSerializer
    implements PrimitiveSerializer<EnrollmentProfileNameRefDto> {
  @override
  final Iterable<Type> types = const [
    EnrollmentProfileNameRefDto,
    _$EnrollmentProfileNameRefDto,
  ];

  @override
  final String wireName = r'EnrollmentProfileNameRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrollmentProfileNameRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'full_name';
    yield object.fullName == null
        ? null
        : serializers.serialize(
            object.fullName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrollmentProfileNameRefDto object, {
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
    required EnrollmentProfileNameRefDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'full_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.fullName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrollmentProfileNameRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrollmentProfileNameRefDtoBuilder();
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
