//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/full_name_profile_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_name_dto.g.dart';

/// StaffNameDto
///
/// Properties:
/// * [id]
/// * [profiles]
@BuiltValue()
abstract class StaffNameDto
    implements Built<StaffNameDto, StaffNameDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'profiles')
  FullNameProfileDto? get profiles;

  StaffNameDto._();

  factory StaffNameDto([void updates(StaffNameDtoBuilder b)]) = _$StaffNameDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffNameDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffNameDto> get serializer => _$StaffNameDtoSerializer();
}

class _$StaffNameDtoSerializer implements PrimitiveSerializer<StaffNameDto> {
  @override
  final Iterable<Type> types = const [StaffNameDto, _$StaffNameDto];

  @override
  final String wireName = r'StaffNameDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffNameDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'profiles';
    yield object.profiles == null
        ? null
        : serializers.serialize(
            object.profiles,
            specifiedType: const FullType.nullable(FullNameProfileDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffNameDto object, {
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
    required StaffNameDtoBuilder result,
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
        case r'profiles':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(FullNameProfileDto),
          ) as FullNameProfileDto?;
          if (valueDes == null) continue;
          result.profiles.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffNameDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffNameDtoBuilder();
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
