//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/alumni_own_registration_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_own_registrations_dto.g.dart';

/// AlumniOwnRegistrationsDto
///
/// Properties:
/// * [data]
@BuiltValue()
abstract class AlumniOwnRegistrationsDto
    implements
        Built<AlumniOwnRegistrationsDto, AlumniOwnRegistrationsDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<AlumniOwnRegistrationDto> get data;

  AlumniOwnRegistrationsDto._();

  factory AlumniOwnRegistrationsDto(
          [void updates(AlumniOwnRegistrationsDtoBuilder b)]) =
      _$AlumniOwnRegistrationsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOwnRegistrationsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOwnRegistrationsDto> get serializer =>
      _$AlumniOwnRegistrationsDtoSerializer();
}

class _$AlumniOwnRegistrationsDtoSerializer
    implements PrimitiveSerializer<AlumniOwnRegistrationsDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOwnRegistrationsDto,
    _$AlumniOwnRegistrationsDto
  ];

  @override
  final String wireName = r'AlumniOwnRegistrationsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOwnRegistrationsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(AlumniOwnRegistrationDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOwnRegistrationsDto object, {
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
    required AlumniOwnRegistrationsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(AlumniOwnRegistrationDto)]),
          ) as BuiltList<AlumniOwnRegistrationDto>;
          result.data.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOwnRegistrationsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOwnRegistrationsDtoBuilder();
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
